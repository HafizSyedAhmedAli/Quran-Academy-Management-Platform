import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface ReportStorage {
  put(key: string, bytes: Uint8Array): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
}

const KEY = /^reports\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/;

export const reportStorageKey = (studentId: string, reportId: string): string =>
  `reports/${studentId}/${reportId}.pdf`;

/** Private storage on local disk. Swap for an S3 adapter later without touching callers. */
export function createLocalReportStorage(baseDir: string): ReportStorage {
  const root = path.resolve(baseDir);

  const resolveKey = (key: string): string => {
    if (!KEY.test(key)) throw new Error('Invalid storage key');
    const full = path.resolve(root, key);
    if (!full.startsWith(root + path.sep)) throw new Error('Invalid storage key');
    return full;
  };

  return {
    async put(key, bytes) {
      const file = resolveKey(key);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, bytes);
    },
    async get(key) {
      const file = resolveKey(key);
      try {
        return await readFile(file);
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw e;
      }
    },
  };
}

export function getReportStorage(): ReportStorage {
  const dir = process.env.REPORT_STORAGE_DIR ?? '.private-storage';
  return createLocalReportStorage(path.resolve(/*turbopackIgnore: true*/ process.cwd(), dir));
}
