# Quran Academy

A management platform for an online Quran academy run by one teacher.

## Features

- **Public home page** with a parent and teacher login
- **Students and parents:** accounts created by the teacher, with parents seeing only their own children
- **Scheduling:** recurring class schedules with Google Meet links
- **Class records:** attendance, lesson notes and progress tracking
- **Monthly reports:** reviewed by the teacher, exported as PDF and shared over WhatsApp

## Tech stack

Next.js, React, TypeScript, PostgreSQL with Prisma, Tailwind CSS, Vitest and Playwright (BDD).

## Local development

Requires [Bun](https://bun.sh) and Docker.

1. Install dependencies with `bun install`.
2. Create a `.env` file:

   ```bash
   DEV_DB_USER=quran
   DEV_DB_PASSWORD=choose-a-password
   DATABASE_URL=postgresql://quran:choose-a-password@localhost:5432/quran_academy_dev
   SESSION_SECRET=any-random-string-of-32-characters-or-more
   ```

3. Run `bun run dev` and open <http://localhost:3000>.

The development seed creates `teacher@example.com` with the password `Teacher#12345`.

Google Meet and WhatsApp need their own `GOOGLE_*`, `TOKEN_ENCRYPTION_KEY` and `WHATSAPP_*`
variables. To show a WhatsApp contact button on the home page, set `CONTACT_WHATSAPP_NUMBER` to the
number with its country code.

## Tests

```bash
bun run test                # unit tests
bun run db:test:up          # test database (needs .env.test)
bun run db:test:migrate
bun run test:integration
bun run test:e2e            # needs the variables listed in .github/workflows/ci.yml
```

`.env.test` needs `TEST_DB_USER`, `TEST_DB_PASSWORD` and a `DATABASE_URL` for
`localhost:5433/quran_academy_test`.

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
