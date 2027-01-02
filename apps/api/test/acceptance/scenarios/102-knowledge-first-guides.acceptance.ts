import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type { GuideCard, GuideDetail, Page } from '@oneohm/api-contracts';
import { publishProblems } from '@oneohm/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closeDb } from '../support/db';
import { testPhoto } from '../support/files';
import { ADMIN, API, Session } from '../support/http';

// The first guides: tooling/knowledge puts them in as drafts, and the owner publishes them.
const TOOL = fileURLToPath(new URL('../../../../../tooling/knowledge/', import.meta.url));
const run = promisify(execFile);

interface GuideFile {
  title: string;
  steps: { title: string; picture?: string }[];
}

describe('The first guides', () => {
  let admin: Session;
  let pictures: string;
  let files: GuideFile[];

  const load = (...more: string[]) =>
    run(process.execPath, [join(TOOL, 'load-guides.mjs'), '--api', API, ...more], {
      env: {
        ...process.env,
        KNOWLEDGE_IDENTIFIER: ADMIN.identifier,
        KNOWLEDGE_PASSWORD: ADMIN.password,
      },
    });
  const drafts = async () => {
    const page = await admin.get<Page<GuideCard>>('/knowledge/guides?status=draft&limit=100');
    return page.items.filter((guide) => files.some((file) => file.title === guide.title));
  };

  beforeAll(async () => {
    admin = await Session.admin();
    pictures = await mkdtemp(join(tmpdir(), 'guides-'));
    const names = (await readdir(join(TOOL, 'guides'))).filter((name) => name.endsWith('.json'));
    files = await Promise.all(
      names.map(async (name) => JSON.parse(await readFile(join(TOOL, 'guides', name), 'utf8'))),
    );
  });
  afterAll(async () => {
    await rm(pictures, { recursive: true, force: true });
    await closeDb();
  });

  it('sends nothing when a picture is missing', async () => {
    await expect(load('--pictures', pictures)).rejects.toThrow(/\.png/);
    expect(await drafts()).toEqual([]);
  });

  it('makes a draft of each guide, ready to publish, and a second run adds nothing', async () => {
    const photo = await testPhoto();
    const names = new Set(files.flatMap((file) => file.steps.map((step) => step.picture)));
    for (const name of names) if (name) await writeFile(join(pictures, name), photo);
    await load('--pictures', pictures);
    await load('--pictures', pictures);

    const made = await drafts();
    expect(made).toHaveLength(files.length);
    for (const card of made) {
      const guide = await admin.get<GuideDetail>(`/knowledge/guides/${card.id}`);
      expect(publishProblems(guide)).toEqual([]);
      const file = files.find((one) => one.title === guide.title);
      expect(guide.steps.map((step) => Boolean(step.pictureFileId))).toEqual(
        file?.steps.map((step) => Boolean(step.picture)),
      );
    }
  });
});
