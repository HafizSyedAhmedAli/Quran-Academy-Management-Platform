import { z } from 'zod';
import { prisma } from '@/server/db/prisma';
import { ConflictError } from '@/server/domain/errors';
import { isUniqueViolation } from '@/server/students/shared';
import { hashPassword } from './password';

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(12, 'Password must be at least 12 characters').max(200),
});

/** Creates a teacher login. Used once on the server, because the dev seed refuses to run there. */
export async function createTeacherAccount(input: {
  email: string;
  password: string;
  allowAdditional?: boolean;
}): Promise<{ id: string; email: string }> {
  const data = schema.parse(input);
  if (!input.allowAdditional && (await prisma.user.count({ where: { role: 'TEACHER' } })) > 0) {
    throw new ConflictError('A teacher account already exists');
  }

  const passwordHash = await hashPassword(data.password);
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: data.email, passwordHash, role: 'TEACHER' },
        select: { id: true, email: true },
      });
      await tx.auditEvent.create({
        data: { actorId: null, action: 'teacher.created', entity: 'User', entityId: user.id },
      });
      return user;
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new ConflictError('A user with this email already exists');
    throw e;
  }
}
