# Deployment guide

A single Linux server (2 GB RAM or more) running Docker. Caddy provides HTTPS, the app runs as one
container (the login rate limiter is in memory, so keep it to one instance), and Postgres is only
reachable inside the Docker network.

## 1. Prepare the server

1. Install Docker Engine and the Compose plugin.
2. Point your domain's DNS A record at the server.
3. Open only ports 22, 80 and 443 in the firewall. Never publish the database port.
4. Clone the repository and `cd` into it.

## 2. Configure

```bash
cp .env.production.example .env.production
chmod 600 .env.production
```

Fill in every value. Generate secrets with `openssl rand -hex 32` (and `openssl rand -base64 32` for
`TOKEN_ENCRYPTION_KEY`). Use the same database password in `PROD_DB_PASSWORD` and `DATABASE_URL`.

## 3. First start

```bash
bun run prod:up          # builds the images, runs migrations, starts everything
bun run prod:logs        # wait for the app to report ready and for the first "[cron] session top-up"
```

Create the first teacher login (once; it refuses to create a second teacher):

```bash
TEACHER_EMAIL=you@example.com TEACHER_PASSWORD='a long passphrase' bun run prod:teacher
```

Then open `https://<your domain>`, log in, and change the password under Account.

## 4. Connect the outside services to the real domain

- **Google:** in Google Cloud, add `https://<domain>/api/google/callback` to the OAuth client's
  redirect URIs and move the consent screen from "Testing" to "In production". While in Testing,
  Google expires the teacher's refresh token after about 7 days.
- **WhatsApp:** set the webhook callback URL to `https://<domain>/api/webhooks/whatsapp` with your
  verify token, subscribe to `messages`, and make sure the `monthly_report` template is approved.

## 5. Backups (do this before real data goes in)

```bash
crontab -e
15 2 * * * cd /path/to/repo && ./scripts/backup.sh >> backups/backup.log 2>&1
```

A backup on the same server is not enough. Copy `backups/` somewhere else every day (for example
`rclone sync ./backups remote:quran-academy-backups`). Once a month run `./scripts/restore-check.sh`
and confirm it prints row counts and "Restore check passed."

To restore for real: stop the app, restore the dump into a fresh database with `pg_restore`, and
unpack the matching `reports-*.tar.gz` into the `quran_academy_prod_reports` volume.

## 6. Updating

```bash
git pull
bun run prod:up
```

Migrations run automatically before the new app starts. Never run `docker compose down -v`: it
deletes the database and report volumes.

## 7. Checks after every deploy

- `https://<domain>/api/health` returns `{"status":"ok"}`.
- The cron container logs `[cron] session top-up created N sessions` (N can be 0).
- Log in as teacher and parent. Finalize a report and open the PDF. Check that Arabic text in a comment
  renders. If it shows as boxes, add a font package (for example `fonts-noto-naskh-arabic`) to the
  `apt-get install` line in the `Dockerfile`.
- Open `https://<domain>/api/cron/generate-sessions`. It must answer 404 (blocked at the proxy).

## Known limits

- One app instance (in-memory login rate limiting).
- PDFs live on a local Docker volume; there is no S3 adapter yet.
- No Content-Security-Policy header yet.
