import { describe, it, expect, beforeEach } from 'vitest';
import { prisma } from '@/server/db/prisma';
import { ForbiddenError, NotFoundError, ValidationError } from '@/server/domain/errors';
import {
  createParent as addParent,
  recordWhatsappConsent,
  updateParent,
} from '@/server/students/parent-commands';
import { resetDb, createTeacher, createParent, teacherActor, parentActor } from './helpers';

const NOW = new Date('2026-12-05T08:00:00Z');
const clock = { now: NOW };
const MISSING = '00000000-0000-4000-8000-000000000000';
const PW = 'Sup3r#Secret-pw';
const countAudit = (action: string) => prisma.auditEvent.count({ where: { action } });

async function parentWithNumber(actor: ReturnType<typeof teacherActor>) {
  return addParent(actor, {
    fullName: 'Ayesha',
    email: 'ayesha@example.com',
    whatsappNumber: '+92 300 1234567',
    password: PW,
  });
}

describe('recordWhatsappConsent', () => {
  beforeEach(resetDb);

  it('records an opt-in with time and note, and audits it', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const p = await parentWithNumber(actor);
    expect(p.whatsappConsent).toBe('UNKNOWN');

    const view = await recordWhatsappConsent(
      actor,
      p.id,
      { status: 'OPTED_IN', note: ' agreed in person ' },
      clock,
    );
    expect(view).toMatchObject({
      whatsappConsent: 'OPTED_IN',
      whatsappConsentNote: 'agreed in person',
    });
    expect(view.whatsappConsentAt).toEqual(NOW);
    expect(await countAudit('parent.whatsapp_consent')).toBe(1);
  });

  it('needs a WhatsApp number before an opt-in, but an opt-out is always allowed', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const noNumber = await addParent(actor, {
      fullName: 'No Number',
      email: 'n@example.com',
      password: PW,
    });
    await expect(
      recordWhatsappConsent(actor, noNumber.id, { status: 'OPTED_IN' }, clock),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(
      (await recordWhatsappConsent(actor, noNumber.id, { status: 'OPTED_OUT' }, clock))
        .whatsappConsent,
    ).toBe('OPTED_OUT');
  });

  it('does not audit an unchanged decision', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const p = await parentWithNumber(actor);
    await recordWhatsappConsent(actor, p.id, { status: 'OPTED_IN' }, clock);
    await recordWhatsappConsent(
      actor,
      p.id,
      { status: 'OPTED_IN' },
      { now: new Date('2026-12-06T08:00:00Z') },
    );
    expect(await countAudit('parent.whatsapp_consent')).toBe(1);
    expect(
      (await prisma.parent.findUniqueOrThrow({ where: { id: p.id } })).whatsappConsentAt,
    ).toEqual(NOW);
  });

  it('rejects unknown parents, bad input and parents themselves', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const p = await parentWithNumber(actor);
    await expect(
      recordWhatsappConsent(actor, MISSING, { status: 'OPTED_IN' }, clock),
    ).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      recordWhatsappConsent(actor, p.id, { status: 'UNKNOWN' }, clock),
    ).rejects.toThrow();
    const other = await createParent('other@example.com');
    await expect(
      recordWhatsappConsent(
        parentActor(other.user, other.parent),
        p.id,
        { status: 'OPTED_IN' },
        clock,
      ),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect((await prisma.parent.findUniqueOrThrow({ where: { id: p.id } })).whatsappConsent).toBe(
      'UNKNOWN',
    );
  });
});

describe('changing a WhatsApp number', () => {
  beforeEach(resetDb);

  it('resets consent, because an opt-in applies to one number', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const p = await parentWithNumber(actor);
    await recordWhatsappConsent(actor, p.id, { status: 'OPTED_IN', note: 'yes' }, clock);

    const updated = await updateParent(actor, p.id, {
      fullName: 'Ayesha',
      whatsappNumber: '+92 301 7654321',
    });
    expect(updated).toMatchObject({
      whatsappNumber: '+923017654321',
      whatsappConsent: 'UNKNOWN',
      whatsappConsentAt: null,
      whatsappConsentNote: null,
    });
    expect(await countAudit('parent.whatsapp_consent_reset')).toBe(1);
  });

  it('keeps consent when the number is unchanged, even in a different format', async () => {
    const t = await createTeacher();
    const actor = teacherActor(t);
    const p = await parentWithNumber(actor);
    await recordWhatsappConsent(actor, p.id, { status: 'OPTED_IN' }, clock);
    const updated = await updateParent(actor, p.id, {
      fullName: 'Ayesha Khan',
      whatsappNumber: '+923001234567',
    });
    expect(updated).toMatchObject({ fullName: 'Ayesha Khan', whatsappConsent: 'OPTED_IN' });
    expect(await countAudit('parent.whatsapp_consent_reset')).toBe(0);
  });
});
