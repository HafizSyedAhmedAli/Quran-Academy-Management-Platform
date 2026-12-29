import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { GET as health } from '@/app/api/health/route';
import { POST as topUp } from '@/app/api/cron/generate-sessions/route';
import { resetDb, createStudent, createSchedule } from './helpers';

const SECRET = 'c'.repeat(48);
const call = (authorization?: string) =>
  topUp(
    new Request('http://localhost/api/cron/generate-sessions', {
      method: 'POST',
      headers: authorization ? { authorization } : {},
    }),
  );

describe('GET /api/health', () => {
  it('reports ok when the database answers, without exposing details', async () => {
    const res = await health();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ok' });
  });
});

describe('POST /api/cron/generate-sessions', () => {
  beforeEach(resetDb);
  afterEach(() => vi.unstubAllEnvs());

  it('is disabled until a strong CRON_SECRET is configured', async () => {
    vi.stubEnv('CRON_SECRET', '');
    expect((await call(`Bearer ${SECRET}`)).status).toBe(503);
    vi.stubEnv('CRON_SECRET', 'too-short');
    expect((await call('Bearer too-short')).status).toBe(503);
  });

  it('rejects a missing or wrong token and creates nothing', async () => {
    vi.stubEnv('CRON_SECRET', SECRET);
    const s = await createStudent('Ali');
    await createSchedule(s.id, { weekday: 1, effectiveFrom: '2026-01-05' });
    expect((await call()).status).toBe(401);
    expect((await call(`Bearer ${'d'.repeat(48)}`)).status).toBe(401);
    expect(await prisma.classSession.count()).toBe(0);
  });

  it('tops up upcoming sessions, idempotently', async () => {
    vi.stubEnv('CRON_SECRET', SECRET);
    const s = await createStudent('Ali');
    await createSchedule(s.id, { weekday: 1, effectiveFrom: '2026-01-05' });

    const first = await call(`Bearer ${SECRET}`);
    expect(first.status).toBe(200);
    const { created } = (await first.json()) as { created: number };
    expect(created).toBeGreaterThanOrEqual(4); // a Monday class in a 28-day window
    expect(await prisma.classSession.count()).toBe(created);

    expect(await (await call(`Bearer ${SECRET}`)).json()).toEqual({ created: 0 });
  });
});
