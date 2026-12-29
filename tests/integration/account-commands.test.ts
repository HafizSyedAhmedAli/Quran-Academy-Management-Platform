import { describe, it, expect, beforeEach } from 'vitest';
import { ZodError } from 'zod';
import { prisma } from '@/server/db/prisma';
import { changePassword, resetParentPassword } from '@/server/auth/account-commands';
import { createTeacherAccount } from '@/server/auth/create-teacher';
import { login } from '@/server/auth/login';
import { resolveActor } from '@/server/auth/session';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '@/server/domain/errors';
import {
  PASSWORD,
  resetDb,
  createParent,
  createTeacher,
  parentActor,
  teacherActor,
} from './helpers';

const NEW_PASSWORD = 'Brand-new#Pass1';
const MISSING = '00000000-0000-4000-8000-000000000000';

describe('changePassword', () => {
  beforeEach(resetDb);

  it('changes the password, signs out other devices, keeps this one and audits it', async () => {
    const p = await createParent('a@example.com');
    const here = await login({ email: 'a@example.com', password: PASSWORD });
    const elsewhere = await login({ email: 'a@example.com', password: PASSWORD });

    await changePassword(
      parentActor(p.user, p.parent),
      { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
      here!.token,
    );

    expect(await resolveActor(here!.token)).not.toBeNull();
    expect(await resolveActor(elsewhere!.token)).toBeNull();
    expect(await login({ email: 'a@example.com', password: PASSWORD })).toBeNull();
    expect(await login({ email: 'a@example.com', password: NEW_PASSWORD })).not.toBeNull();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: p.user.id } });
    expect(user.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(await prisma.auditEvent.count({ where: { action: 'user.password_changed' } })).toBe(1);
  });

  it('signs out every device when no current session is given', async () => {
    const p = await createParent('a@example.com');
    const a = await login({ email: 'a@example.com', password: PASSWORD });
    await changePassword(parentActor(p.user, p.parent), {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
    });
    expect(await resolveActor(a!.token)).toBeNull();
  });

  it('rejects a wrong current password, an unchanged password and a weak one, changing nothing', async () => {
    const p = await createParent('a@example.com');
    const actor = parentActor(p.user, p.parent);
    const before = (await prisma.user.findUniqueOrThrow({ where: { id: p.user.id } })).passwordHash;

    await expect(
      changePassword(actor, { currentPassword: 'wrong-password', newPassword: NEW_PASSWORD }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      changePassword(actor, { currentPassword: PASSWORD, newPassword: PASSWORD }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      changePassword(actor, { currentPassword: PASSWORD, newPassword: 'short' }),
    ).rejects.toBeInstanceOf(ZodError);

    expect((await prisma.user.findUniqueOrThrow({ where: { id: p.user.id } })).passwordHash).toBe(
      before,
    );
    expect(await prisma.auditEvent.count()).toBe(0);
  });

  it('works for the teacher too', async () => {
    const t = await createTeacher();
    await changePassword(teacherActor(t), { currentPassword: PASSWORD, newPassword: NEW_PASSWORD });
    expect(await login({ email: t.email, password: NEW_PASSWORD })).toMatchObject({
      role: 'TEACHER',
    });
  });
});

describe('resetParentPassword', () => {
  beforeEach(resetDb);

  it('lets the teacher set a new temporary password and signs the parent out everywhere', async () => {
    const t = await createTeacher();
    const p = await createParent('a@example.com');
    const session = await login({ email: 'a@example.com', password: PASSWORD });

    await resetParentPassword(teacherActor(t), p.parent.id, { password: 'A-new-temp-pass1' });

    expect(await resolveActor(session!.token)).toBeNull();
    expect(await login({ email: 'a@example.com', password: PASSWORD })).toBeNull();
    expect(await login({ email: 'a@example.com', password: 'A-new-temp-pass1' })).not.toBeNull();
    const event = await prisma.auditEvent.findFirstOrThrow({
      where: { action: 'parent.password_reset' },
    });
    expect(event).toMatchObject({ actorId: t.id, entityId: p.parent.id });
  });

  it('is teacher-only, validates the password and rejects unknown parents', async () => {
    const t = await createTeacher();
    const p = await createParent('a@example.com');
    const other = await createParent('b@example.com');
    await expect(
      resetParentPassword(parentActor(other.user, other.parent), p.parent.id, {
        password: 'A-new-temp-pass1',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    await expect(
      resetParentPassword(teacherActor(t), p.parent.id, { password: 'short' }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      resetParentPassword(teacherActor(t), MISSING, { password: 'A-new-temp-pass1' }),
    ).rejects.toBeInstanceOf(NotFoundError);
    expect(await login({ email: 'a@example.com', password: PASSWORD })).not.toBeNull();
  });
});

describe('createTeacherAccount (first account in production)', () => {
  beforeEach(resetDb);

  it('creates a teacher with an Argon2id hash who can log in, and audits it', async () => {
    const created = await createTeacherAccount({
      email: '  Teacher@Example.com ',
      password: 'A-long-passphrase-1',
    });
    expect(created.email).toBe('teacher@example.com');
    const user = await prisma.user.findUniqueOrThrow({ where: { id: created.id } });
    expect(user.role).toBe('TEACHER');
    expect(user.passwordHash.startsWith('$argon2id$')).toBe(true);
    expect(
      await login({ email: 'teacher@example.com', password: 'A-long-passphrase-1' }),
    ).toMatchObject({ role: 'TEACHER' });
    expect(
      await prisma.auditEvent.count({ where: { action: 'teacher.created', actorId: null } }),
    ).toBe(1);
  });

  it('refuses a weak password or bad email, and a second teacher unless explicitly allowed', async () => {
    await expect(
      createTeacherAccount({ email: 't@example.com', password: 'short-pass' }),
    ).rejects.toBeInstanceOf(ZodError);
    await expect(
      createTeacherAccount({ email: 'not-an-email', password: 'A-long-passphrase-1' }),
    ).rejects.toBeInstanceOf(ZodError);

    await createTeacherAccount({ email: 't1@example.com', password: 'A-long-passphrase-1' });
    await expect(
      createTeacherAccount({ email: 't2@example.com', password: 'A-long-passphrase-1' }),
    ).rejects.toBeInstanceOf(ConflictError);
    await createTeacherAccount({
      email: 't2@example.com',
      password: 'A-long-passphrase-1',
      allowAdditional: true,
    });
    expect(await prisma.user.count({ where: { role: 'TEACHER' } })).toBe(2);
  });

  it('refuses an email that is already in use', async () => {
    await createParent('taken@example.com');
    await expect(
      createTeacherAccount({ email: 'taken@example.com', password: 'A-long-passphrase-1' }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
