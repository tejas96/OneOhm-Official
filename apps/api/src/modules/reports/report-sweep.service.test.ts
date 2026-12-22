import { Logger } from '@nestjs/common';
import { createDatabaseConnection, type Database } from '@oneohm/database';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { scripted } from '../site-activity/travel-test-kit';
import type { ReportArchiveService } from './report-archive.service';
import { ReportSweepService } from './report-sweep.service';

// Nothing listens on port 1: the real client then fails as it does when the database is away.
const away = createDatabaseConnection('postgres://secret-user:secret@127.0.0.1:1/secret-db').db;
const withProject = () => scripted([[{ id: 'project-1' }]]).tx as unknown as Database;

function sweeper(first: Database) {
  let db = first;
  const refresh = vi.fn(async () => ({ saved: 0, unchanged: 1 }));
  const service = new ReportSweepService(
    { select: (...columns: []) => db.select(...columns) } as unknown as Database,
    { refresh } as unknown as ReportArchiveService,
  );
  return { service, refresh, use: (next: Database) => (db = next) };
}

const logged = vi.spyOn(Logger.prototype, 'error');
beforeEach(() => logged.mockReset().mockImplementation(() => undefined));

describe('the report check when the database is away', () => {
  it('logs one short line and does not fail', async () => {
    const { service } = sweeper(away);
    await expect(service.sweep()).resolves.toBeUndefined();
    expect(logged.mock.calls).toEqual([
      ['Report check failed: ECONNREFUSED. The next check is in 10 minutes.'],
    ]);
  });

  it('checks the projects again at the next turn', async () => {
    const { service, refresh, use } = sweeper(away);
    await service.sweep();
    use(withProject());
    await service.sweep();
    expect(refresh).toHaveBeenCalledExactlyOnceWith('project-1', null, 'auto');
  });

  it('logs a short line for a project when the database goes away during the check', async () => {
    const { service, refresh } = sweeper(withProject());
    refresh.mockImplementation(() => away.transaction(async () => ({ saved: 0, unchanged: 0 })));
    await service.sweep();
    expect(logged.mock.calls).toEqual([['Report check for project-1 failed: ECONNREFUSED']]);
  });
});
