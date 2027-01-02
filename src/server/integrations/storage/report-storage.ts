import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { get, put } from '@vercel/blob';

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

/** Private Vercel Blob store, for hosts without a lasting disk. */
export function createBlobReportStorage(): ReportStorage {
  const check = (key: string) => {
    if (!KEY.test(key)) throw new Error('Invalid storage key');
  };
  return {
    async put(key, bytes) {
      check(key);
      await put(key, Buffer.from(bytes), {
        access: 'private',
        allowOverwrite: true,
        contentType: 'application/pdf',
      });
    },
    async get(key) {
      check(key);
      const found = await get(key, { access: 'private' });
      if (!found?.stream) return null;
      return new Uint8Array(await new Response(found.stream).arrayBuffer());
    },
  };
}

export function getReportStorage(): ReportStorage {
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    return createBlobReportStorage();
  }
  // A Vercel function's disk is temporary, so writing there would silently lose reports.
  if (process.env.VERCEL) throw new Error('Connect a private Vercel Blob store to this project');
  const dir = process.env.REPORT_STORAGE_DIR ?? '.private-storage';
  return createLocalReportStorage(path.resolve(/*turbopackIgnore: true*/ process.cwd(), dir));
}
