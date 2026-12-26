import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createLocalReportStorage, reportStorageKey } from './report-storage';

async function storage() {
  return createLocalReportStorage(await mkdtemp(path.join(tmpdir(), 'qa-reports-')));
}

describe('local report storage', () => {
  it('stores and reads bytes', async () => {
    const s = await storage();
    const key = reportStorageKey(randomUUID(), randomUUID());
    await s.put(key, Buffer.from('%PDF-test'));
    expect(Buffer.from((await s.get(key))!).toString()).toBe('%PDF-test');
  });

  it('returns null for a missing file', async () => {
    const s = await storage();
    expect(await s.get(reportStorageKey(randomUUID(), randomUUID()))).toBeNull();
  });

  it('rejects keys that could escape the storage folder', async () => {
    const s = await storage();
    for (const key of [
      '../evil.pdf',
      '/etc/passwd',
      'reports/../../x.pdf',
      'reports/a/b.pdf',
      'x',
    ]) {
      await expect(s.put(key, Buffer.from('x'))).rejects.toThrow();
      await expect(s.get(key)).rejects.toThrow();
    }
  });
});
