import { prisma } from '@/server/db/prisma';
import type { Actor } from '@/server/domain/access-policy';
import { changePasswordSchema, resetPasswordSchema } from '@/server/domain/account-schemas';
import { NotFoundError, ValidationError } from '@/server/domain/errors';
import { parseId, requireTeacher } from '@/server/students/shared';
import { hashPassword, verifyPassword } from './password';
import { hashSessionToken } from './session';

/**
 * Changes the signed-in user's own password. Other devices are signed out; the session in
 * `keepSessionToken` (the one making the request) stays signed in.
 */
export async function changePassword(
  actor: Actor,
  input: unknown,
  keepSessionToken?: string,
): Promise<void> {
  const data = changePasswordSchema.parse(input);
  const user = await prisma.user.findUnique({ where: { id: actor.userId } });
  if (!user || !user.isActive) throw new NotFoundError();
  if (!(await verifyPassword(user.passwordHash, data.currentPassword))) {
    throw new ValidationError('Your current password is incorrect');
  }

  const passwordHash = await hashPassword(data.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
    await tx.authSession.deleteMany({
      where: {
        userId: user.id,
        ...(keepSessionToken ? { tokenHash: { not: hashSessionToken(keepSessionToken) } } : {}),
      },
    });
    await tx.auditEvent.create({
      data: {
        actorId: user.id,
        action: 'user.password_changed',
        entity: 'User',
        entityId: user.id,
      },
    });
  });
}

export async function resetParentPassword(
  actor: Actor,
  parentId: string,
  input: unknown,
): Promise<void> {
  requireTeacher(actor);
  const id = parseId(parentId);
  const { password } = resetPasswordSchema.parse(input);
  const parent = await prisma.parent.findUnique({ where: { id }, select: { userId: true } });
  if (!parent) throw new NotFoundError();

  const passwordHash = await hashPassword(password);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: parent.userId }, data: { passwordHash } });
    await tx.authSession.deleteMany({ where: { userId: parent.userId } });
    await tx.auditEvent.create({
      data: {
        actorId: actor.userId,
        action: 'parent.password_reset',
        entity: 'Parent',
        entityId: id,
      },
    });
  });
}
