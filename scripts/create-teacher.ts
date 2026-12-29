import { ZodError } from 'zod';
import { createTeacherAccount } from '../src/server/auth/create-teacher';
import { prisma } from '../src/server/db/prisma';

async function main() {
  const email = process.env.TEACHER_EMAIL;
  const password = process.env.TEACHER_PASSWORD;
  if (!email || !password) throw new Error('Set TEACHER_EMAIL and TEACHER_PASSWORD');
  const teacher = await createTeacherAccount({
    email,
    password,
    allowAdditional: process.env.ALLOW_ADDITIONAL_TEACHER === '1',
  });
  console.log(`Created teacher account for ${teacher.email}`);
}

main()
  .catch((e: unknown) => {
    console.error(
      e instanceof ZodError
        ? e.issues.map((i) => i.message).join('; ')
        : e instanceof Error
          ? e.message
          : e,
    );
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
