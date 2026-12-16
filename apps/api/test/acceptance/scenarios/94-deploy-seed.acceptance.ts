import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { closeDb, rows } from '../support/db';

const require = createRequire(import.meta.url);
/** What the live `migrate` job runs after the migrations, on every deploy. */
const SEED = join(dirname(require.resolve('@oneohm/database')), 'seed/seed.cli.js');

const count = async (sku: string) =>
  (await rows<{ n: number }>('SELECT count(*)::int AS n FROM products WHERE sku = $1', [sku]))[0]
    ?.n;

// The legacy import replaced the starter catalog on live; the seed must not undo that.
describe('The seed of a deploy', () => {
  afterAll(closeDb);

  it('a deploy does not bring back a starter product that was removed', async () => {
    expect(await count('PNL-DCR-580')).toBe(1);
    await rows("UPDATE products SET sku = 'KEPT-580' WHERE sku = 'PNL-DCR-580'");
    try {
      execFileSync(process.execPath, [SEED], {
        env: { ...process.env, DATABASE_URL: process.env.ACCEPTANCE_DATABASE_URL },
        stdio: 'pipe',
      });
      expect(await count('PNL-DCR-580')).toBe(0);
    } finally {
      // Without the fix the seed added it again, which would block the rename.
      await rows("DELETE FROM products WHERE sku = 'PNL-DCR-580'");
      await rows("UPDATE products SET sku = 'PNL-DCR-580' WHERE sku = 'KEPT-580'");
    }
  });
});
