import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { type Ctx, groupId } from './customer-import.js';

// The import writes down each customer group it makes, so its undo can take them out again.
// A group that was there before the import is never written down.

function ctxWith(existing: Record<string, string>) {
  const remembered: unknown[][] = [];
  let next = 0;
  const target = {
    query: async (sql: string, params: unknown[] = []) => {
      if (sql.includes('insert into customer_groups')) {
        const name = String(params[0]).toLowerCase();
        if (existing[name]) return { rows: [] };
        existing[name] = `new-group-${++next}`;
        return { rows: [{ id: existing[name] }] };
      }
      if (sql.includes('from customer_groups')) {
        const id = existing[String(params[0]).toLowerCase()];
        return { rows: id ? [{ id }] : [] };
      }
      if (sql.includes('legacy_import.id_map')) {
        remembered.push(params);
        return { rows: [] };
      }
      throw new Error(`Unexpected query: ${sql}`);
    },
  } as unknown as pg.Client;
  const ctx = { target, groups: new Map<string, string>() } as unknown as Ctx;
  return { ctx, remembered };
}

describe('customer groups made by the import', () => {
  it('writes down a group it makes', async () => {
    const { ctx, remembered } = ctxWith({});
    const id = await groupId(ctx, 'satara east');
    expect(id).toBe('new-group-1');
    expect(remembered).toEqual([
      ['customers', 'customer_groups', 'satara east', 'customer_groups', 'new-group-1'],
    ]);
  });

  it('does not write down a group that was there before', async () => {
    const { ctx, remembered } = ctxWith({ 'satara east': 'old-group' });
    expect(await groupId(ctx, 'Satara East')).toBe('old-group');
    expect(remembered).toEqual([]);
  });

  it('finds the group the app stored when the old name has a quote mark', async () => {
    const { ctx, remembered } = ctxWith({ 'rams group': 'old-group' });
    expect(await groupId(ctx, "Ram's group")).toBe('old-group');
    expect(remembered).toEqual([]);
  });

  it('treats two old names that differ only by a quote mark as one new group', async () => {
    const { ctx, remembered } = ctxWith({});
    const first = await groupId(ctx, "Ram's group");
    expect(await groupId(ctx, 'Rams group')).toBe(first);
    expect(remembered).toHaveLength(1);
  });

  it('writes a new group down once, however many customers it has', async () => {
    const { ctx, remembered } = ctxWith({});
    await groupId(ctx, 'Karad');
    await groupId(ctx, 'karad');
    expect(remembered).toHaveLength(1);
  });
});
