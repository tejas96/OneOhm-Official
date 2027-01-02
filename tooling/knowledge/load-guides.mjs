#!/usr/bin/env node
// Puts the first guides into the Knowledge Centre as drafts, through the normal API.
// A guide whose title is already there (draft, published or archived) is left alone, so
// a second run adds nothing. See README.md.
//
//   KNOWLEDGE_IDENTIFIER=… KNOWLEDGE_PASSWORD=… \
//     node tooling/knowledge/load-guides.mjs --api <address> [--pictures <folder>]
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { parseArgs } from 'node:util';

const GUIDES = new URL('./guides/', import.meta.url);
const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

class Stop extends Error {}

/** The sign-in goes to this address, so it must be this computer or a safe (https) one. */
function addressOf(value) {
  if (!value) throw new Stop('Say where to load them: --api <address of the API, ending in /v1>');
  const url = new URL(value);
  const here = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !here) throw new Stop('The address must start with https://');
  return value.replace(/\/+$/, '');
}

/** The API as a signed-in person; keeps the session's cookies. */
async function signIn(api, identifier, password) {
  if (!identifier || !password)
    throw new Stop('Set KNOWLEDGE_IDENTIFIER and KNOWLEDGE_PASSWORD first.');
  const cookies = new Map();
  const call = async (method, path, body) => {
    const form = body instanceof FormData;
    const reply = await fetch(`${api}${path}`, {
      method,
      headers: {
        ...(body && !form ? { 'content-type': 'application/json' } : {}),
        cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
        'x-oneohm-csrf': cookies.get('oneohm_csrf') ?? '',
      },
      ...(body ? { body: form ? body : JSON.stringify(body) } : {}),
    });
    for (const line of reply.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      cookies.set(pair.slice(0, at), pair.slice(at + 1));
    }
    const text = await reply.text();
    if (!reply.ok) throw new Stop(`${method} ${path} → ${reply.status} ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  };
  await call('POST', '/auth/sign-in', { identifier, password });
  return call;
}

async function readGuides() {
  const names = (await readdir(GUIDES)).filter((name) => name.endsWith('.json')).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await readFile(new URL(name, GUIDES)))));
}

/** Every picture must be there before anything is sent: no half-loaded guides. */
function checkPictures(guides, folder) {
  const names = guides.flatMap((guide) => guide.steps.flatMap((step) => step.picture ?? []));
  const missing = [...new Set(names)].filter((name) => !existsSync(join(folder, name)));
  if (missing.length > 0) throw new Stop(`Not in ${folder}: ${missing.join(', ')}`);
}

async function titlesThere(call) {
  const titles = new Set();
  for (const status of ['draft', 'published', 'archived']) {
    let cursor = null;
    do {
      const query = new URLSearchParams({ status, limit: '100', ...(cursor ? { cursor } : {}) });
      const page = await call('GET', `/knowledge/guides?${query}`);
      for (const guide of page.items) titles.add(guide.title);
      cursor = page.nextCursor;
    } while (cursor);
  }
  return titles;
}

async function uploadPicture(call, folder, name) {
  const form = new FormData();
  form.set('name', name);
  const bytes = await readFile(join(folder, name));
  form.set('file', new Blob([bytes], { type: TYPES[extname(name)] }), name);
  return (await call('POST', '/knowledge/files', form)).id;
}

async function makeDraft(call, guide, folder) {
  const ids = new Map();
  for (const { picture } of guide.steps)
    if (folder && picture && !ids.has(picture))
      ids.set(picture, await uploadPicture(call, folder, picture));
  await call('POST', '/knowledge/guides', {
    title: guide.title,
    department: guide.department,
    screen: guide.screen,
    summary: guide.summary,
    beforeStart: guide.beforeStart,
    steps: guide.steps.map((step) => ({
      id: randomUUID(),
      title: step.title,
      body: step.body,
      tip: step.tip ?? null,
      warning: step.warning ?? null,
      pictureFileId: ids.get(step.picture) ?? null,
    })),
    videoFileId: null,
    fileIds: [],
    roleKeys: [],
    pinned: guide.pinned,
  });
}

async function main() {
  const { values } = parseArgs({
    options: { api: { type: 'string' }, pictures: { type: 'string' } },
  });
  const api = addressOf(values.api);
  const guides = await readGuides();
  if (values.pictures) checkPictures(guides, values.pictures);
  else console.info('No --pictures folder: the guides come without pictures.');
  const call = await signIn(api, process.env.KNOWLEDGE_IDENTIFIER, process.env.KNOWLEDGE_PASSWORD);
  const there = await titlesThere(call);
  let made = 0;
  for (const guide of guides) {
    if (there.has(guide.title)) {
      console.info(`already there  ${guide.title}`);
      continue;
    }
    await makeDraft(call, guide, values.pictures);
    made += 1;
    console.info(`draft made     ${guide.title}`);
  }
  console.info(`${made} made, ${guides.length - made} already there.`);
}

main().catch((error) => {
  console.error(error instanceof Stop ? error.message : error);
  process.exitCode = 1;
});
