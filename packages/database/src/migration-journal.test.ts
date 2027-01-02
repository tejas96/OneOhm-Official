import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const FOLDER = join(__dirname, '../migrations');
const { entries } = JSON.parse(readFileSync(join(FOLDER, 'meta/_journal.json'), 'utf8')) as {
  entries: { idx: number; when: number; tag: string }[];
};

// Drizzle applies only migrations dated after the last one it applied, and says nothing about
// the others: a branch merged late, with an older date, would never reach the live database.
describe('migration journal', () => {
  it('runs every migration: numbers have no gap and each date is later than the one before', () => {
    entries.forEach((entry, index) => {
      expect(entry.idx).toBe(index);
      expect(entry.tag.startsWith(String(index).padStart(4, '0'))).toBe(true);
      expect(entry.when, entry.tag).toBeGreaterThan(entries[index - 1]?.when ?? 0);
    });
  });

  it('gives every old inverter its type', () => {
    // Written by hand: a migration generated again after a merge loses it, and then every
    // inverter on live asks for its type before it can be saved.
    const file = entries.find((entry) => entry.tag.endsWith('_product_form'))?.tag;
    expect(readFileSync(join(FOLDER, `${file}.sql`), 'utf8')).toContain(
      'UPDATE "products" SET "technology"',
    );
  });

  it('the migration gives managers the permission to write guides', () => {
    // Also by hand: the seed never changes a role that exists, so without it nobody on live
    // could write a guide.
    const file = entries.find((entry) => entry.tag.endsWith('_knowledge'))?.tag;
    expect(file).toBeDefined();
    expect(readFileSync(join(FOLDER, `${file}.sql`), 'utf8')).toContain("'knowledge.manage'");
  });

  it('has one SQL file for each entry', () => {
    const files = readdirSync(FOLDER)
      .filter((file) => file.endsWith('.sql'))
      .sort();
    expect(files).toEqual(entries.map((entry) => `${entry.tag}.sql`));
  });
});
