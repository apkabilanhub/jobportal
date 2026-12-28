# Production Deployment

For the proposed Azure release architecture, remaining work and rollout sequence, see [Azure hosting plan](AZURE_HOSTING_PLAN.md).

The [Phase 1 and Phase 3 rollout guide](PHASE_1_3_ROLLOUT.md) covers the trust migration, staging template and recovery checks.

## Required services

- MySQL 9
- PostgreSQL 17 for the Spring API
- Redis 7 for caching
- Node.js 24 API
- Nginx frontend container
- SMTP provider for password reset email
- Stripe account for real payments

## Environment

For direct local API use, copy `frontend/.env.example` to `frontend/.env`. For Compose, copy it to the repository root as `.env`, because Compose reads environment substitutions from the root `.env` file. Replace every development secret before production use.

Required production settings:

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, and `DB_NAME`
- `JWT_SECRET` and `REFRESH_TOKEN_SECRET` with at least 32 random characters each
- `CORS_ORIGINS`
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM`
- `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`

Use a secret manager rather than committing `.env` files.

The Spring API reads `POSTGRES_PASSWORD`, `JWT_SECRET`, `CORS_ORIGINS`, `REQUIRE_VERIFIED_EMAIL`, and SMTP variables. The local Compose default uses private local resume storage; set `STORAGE_MODE=s3` and provide `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY`, and `S3_SECRET_KEY` for a production object store. `OPENAI_API_KEY` enables the AI endpoints. Set both `APP_ADMIN_EMAIL` and a password of at least 16 characters to bootstrap the initial administrator.
The API now refuses to start in production when the token secrets, CORS origins, or database password are missing or still use placeholder values. It also refuses logins from the seeded `@example.com` demonstration accounts.

Do not load `sql/02_seed.sql` or the generated job scripts into a live marketplace database. They contain sample users, jobs, applications, and company/job associations. Production jobs must come from verified employers or a trusted, licensed feed. The real company directory entries do not mean those companies have partnered with this platform.

## Container deployment

Build and run the complete stack:

```bash
docker compose up --build
```

The Compose defaults are for local development only. For production, set `NODE_ENV=production` in the root `.env`, provide real DB credentials and both long random token secrets, set `CORS_ORIGINS`, and use a TLS-terminating reverse proxy. Production API startup rejects missing or placeholder secrets.

The frontend is served by Nginx on `http://localhost:5173`. Nginx proxies `/api` and `/uploads` to the API container.

For a production host:

1. Terminate TLS at a load balancer or reverse proxy.
2. Use managed MySQL and Redis where possible.
3. Set `NODE_ENV=production`.
4. Configure SMTP and Stripe secrets.
5. Run database migrations before deploying a new API image.
6. Use a rolling deployment with health checks on `/api/health`.
7. Store uploaded resumes in private object storage or a private persistent volume and allow downloads only through authenticated, authorized requests. The API no longer exposes the upload directory as a public static path.

## Database backup

Create a daily logical backup and test restoration monthly:

```bash
bash scripts/backup_mysql.sh
```

Store encrypted backups outside the application host and retain restore evidence.

For the Spring/PostgreSQL API, use `scripts/backup_postgres.sh` with `DATABASE_URL` set and an encrypted, persistent backup directory:

```bash
BACKUP_DIR=/secure/backups/talentra ./scripts/backup_postgres.sh
```

The script writes a custom-format `pg_dump`, checks that `pg_restore` can read its catalog, and writes a SHA-256 file. Restore rehearsal is still required before production cutover; restore only into a disposable database unless replacing a live database is explicitly intended.

## Monitoring

- Monitor `/api/health/live` and `/api/health/ready`. Administrators can review recent metrics at `/api/admin/operations`.
- Alert on database failures, elevated `5xx` responses, payment webhook failures, and queue latency.
- Export Pino logs to a centralized log service.
- Add tracing for API requests and database queries.

## Portal feature deployment

Deploy the API and frontend together for company profiles, application timelines, the recruiter dashboard and career roadmaps. Back up and apply `sql/09_trust_and_moderation.sql` to existing databases before deploying the updated API. For existing demo databases, review `sql/05_company_profiles.sql` to populate missing demo company overviews. See [migration guidance](MIGRATION.md).

The standard local development UI runs on the Vite port shown in the terminal. The API defaults to port 4000.
