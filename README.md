# Talentra and Recruitment Database

This project provides a MySQL database for candidate, employer, recruiter, job application, gig, wallet, subscription, device, consultant sourcing, security, and audit workflows.

## Global platform stack migration

The supplied global-platform brief calls for React/TypeScript, Spring Boot/Java, and PostgreSQL. The new Spring API and PostgreSQL migration are in `backend/`; the existing React/Express/MySQL site remains active while the full feature and data cutover is completed. The frontend now has a TypeScript entrypoint and typed API client. Public jobs and companies can be read from Spring by setting `VITE_PLATFORM_API_BASE_URL=http://localhost:8080/api/v1`; authenticated portal workflows still use the existing API at this stage.

See the [implementation checklist](docs/PLATFORM_IMPLEMENTATION_STATUS.md) for exact completed and pending items, and the [Spring API guide](backend/README.md) for local setup and endpoints. The Spring API tests run with `npm run test:backend`; TypeScript checks run with `npm run typecheck`.

See the [Phase 1 and Phase 3 rollout guide](docs/PHASE_1_3_ROLLOUT.md) for listing verification, moderation, authorized board synchronization and Azure staging.

## Technology stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| Interface | React 19, JavaScript, HTML and CSS | Responsive English-language portal |
| Development | Vite | Local development and production builds |
| API | Node.js and Express | REST endpoints and application workflows |
| Data | MySQL 9 | Jobs, companies, applications and matching |
| Caching | Redis, optional | Cache repeated job searches |
| Search | Elasticsearch, optional | Full-text search endpoint |
| Live updates | Socket.IO | Notifications |
| Files and email | Multer, PDF Parse, Mammoth and Nodemailer | Resume processing and email delivery |
| Payments | Stripe or demo payments | Payment orders and webhooks |
| Operations | Pino, Swagger UI, Docker Compose and Nginx | Logs, API reference and deployment |
| Validation | Vitest, React Testing Library, Supertest, Oxlint and SQL tests | UI, API and database checks |
| Automation | GitHub Actions | Build and test workflow |

MySQL remains the active data store for the existing app. PostgreSQL is the target data store for the new API. Redis, Elasticsearch, SMTP and Stripe depend on configuration.

## Requirements

- MySQL 9 or a compatible MySQL server
- MySQL command-line client
- Node.js 24 and npm for the API and frontend

## Clean installation

From the project directory:

```bash
mysql -e "DROP DATABASE IF EXISTS job_portal;"
mysql < sql/01_schema.sql
mysql < sql/02_seed.sql
mysql < sql/03_matching_procedures.sql
mysql < sql/04_demo_job_details.sql
mysql < sql/05_company_profiles.sql
mysql < sql/06_marketplace_features.sql
mysql < sql/07_marketplace_matching.sql
mysql < sql/08_calendar_sync.sql
mysql < sql/09_trust_and_moderation.sql
mysql < sql/10_recruiter_demo_workflow.sql
```

Migration 10 repairs assignments for marked sample jobs and creates five fictional
applicants for the local recruiter demo. Sign in as `recruiter1@example.com`
with `Talentra123!` and open **Recruiter dashboard** or **Pipeline**.
Recruiters see applications for directly assigned jobs and their assigned
organisations. Unassigned sample listings go to the labeled demo inbox; real
and imported listings are not routed there. The five demo candidates use
addresses `demo.applicant1@example.com` through `demo.applicant5@example.com`.

Back up existing data before applying migration 10. Its demo seed is for
development only; do not run it against a production database. The API requires
the routing table created by migration 10.

## Automated test suite

Run all tests from a clean database:

```bash
chmod +x tests/run_all_tests.sh
tests/run_all_tests.sh
```

The runner creates the schema, loads demonstration data, and executes tests in numerical order.

## Test coverage

The suite covers schema structure, all module CRUD workflows, foreign keys, negative operations, data integrity, security and audit constraints, end-to-end workflows, and `EXPLAIN` plans on the demonstration dataset.

## 20-cycle quality assurance

Run the separate 20-cycle QA suite:

```bash
chmod +x qa_cycles/run_20_cycles.sh
qa_cycles/run_20_cycles.sh
```

The suite includes a 5,000-row temporary synthetic data cycle for query-plan validation. It does not claim million-record performance.

## Performance scope

Performance tests execute against the small demonstration dataset only. Full scale testing is not claimed. An optional larger synthetic dataset script is available at `sql/scale_testing.sql`.

## Candidate-job matching

The database includes TF-IDF cosine skill similarity and weighted candidate ranking. Open jobs are ranked for each candidate using:

- 40% skill similarity
- 25% experience
- 15% education
- 10% location
- 10% salary

The candidate matches endpoint refreshes that candidate’s results. Run `CALL refresh_candidate_job_matches();` to refresh all stored matches after changes to skills or open jobs. Results are stored in `candidate_job_matches`.

## React frontend

The `frontend/` directory contains a React job portal that connects to MySQL through an Express API.

```bash
mysql < sql/01_schema.sql
mysql < sql/02_seed.sql
mysql < sql/06_marketplace_features.sql
mysql < sql/07_marketplace_matching.sql
mysql < sql/08_calendar_sync.sql
mysql < sql/09_trust_and_moderation.sql
mysql < sql/10_recruiter_demo_workflow.sql

cd frontend
npm ci
npm run server
# In a second terminal, from frontend/
npm run dev
```

The API runs at `http://localhost:4000` and the frontend runs at the Vite URL shown in the terminal.

## Company profiles and career tools

- Company profiles cover 500 real companies. Their official websites and brand marks are shown where available; unknown headquarters or founding dates are left blank rather than guessed.
- The development seed distributes 1000 sample open roles evenly: exactly 2 roles per company. These are not verified current vacancies and do not imply a partnership with any listed company.
- The first 100 company marks are bundled locally. The other 400 use official-site favicons and fall back to initials if the site icon cannot load.
- Company profiles open from the company name or profile link. They show office locations, role types, and associated sample jobs.
- Candidates can expand an application timeline to review dated status changes.
- Recruiters can open the dashboard to see application stages and counts for their assigned jobs.
- Candidates can build a role-based career roadmap. It combines listed skills across open jobs with the same role title, hides company details in the roadmap, and tracks learning steps in the current browser.

## Completed platform workflow

- Candidate profiles, resume uploads, saved jobs, applications, and matching
- Employer and recruiter job posting, pipeline, notes, interviews, and bulk status
- Gig applications and consultant sourcing
- Wallet, subscription, Stripe/demo payment, and webhook processing
- Password reset, refresh-token rotation, role management, and Socket.IO notifications
- Production Nginx frontend container and Docker Compose stack
- CI validation for lint, tests, build, dependency audit, and container builds

## User experience upgrades

- Mobile-first navigation with a dedicated menu toggle
- Installable PWA with offline page caching
- Light and dark themes
- English interface
- Loading skeletons and accessible status announcements
- Local profile draft autosave
- Resume upload progress feedback
- Notification center
- Keyboard shortcuts: `/` for search, `N` for notifications, `T` for theme, and `?` for help

See [API documentation](docs/API.md), [production deployment](docs/DEPLOYMENT.md), and [database migration strategy](docs/MIGRATION.md).

## Production upgrade foundations

- JWT access tokens use a 15-minute lifetime and refresh sessions use a 7-day lifetime.
- Login and API endpoints use rate limiting.
- Helmet headers and explicit CORS origins are enabled.
- Redis caching is used when `REDIS_URL` is configured; the API falls back to direct MySQL queries.
- Resume uploads accept PDF, DOC, and DOCX files up to 5 MB.
- Uploaded resume files are not served as public static files. Downloads use an authenticated route with candidate, employer, recruiter, and application checks.
- Production startup requires real JWT secrets, explicit CORS origins, and a database password. Seeded demo accounts and demo payment webhooks are disabled in production.
- The demo seed contains sample listings. Do not load it into a live marketplace; connect verified employers or a trusted, licensed vacancy source first.
- Swagger API documentation is available at `http://localhost:4000/api/docs/`.
- Structured Pino request logs and `/api/metrics` are included for administration.
- Docker Compose starts MySQL, Redis, the API, and the Vite frontend.
- Copy `frontend/.env.example` to `frontend/.env` and replace development secrets before deployment.

## Talentra hackathon laptop-scale seed

Generate a smoke dataset:

```bash
node scripts/generate_laptop_scale.js --candidates=1000 --jobs=1000 --applications=5000
```

Generate the docket target on a large MySQL instance:

```bash
node scripts/generate_laptop_scale.js --target --batch=1000
```

The target mode requests 1 million candidates, 100 thousand jobs, and 5 million applications. It is not loaded automatically by the test runner.

## 500-company sample directory

The clean SQL seed creates 500 real-company profiles and 1000 evenly distributed sample roles, exactly two per company. The listings are sample data and are not verified current vacancies. For an existing demo database, inspect the safe plan first and then apply it:

```bash
node scripts/updateCompanyProfiles.js
node scripts/updateCompanyProfiles.js --apply
```

The update adds missing company profiles and sample roles while leaving application-linked, saved, and sourced jobs attached to their current companies. It aborts if protected roles prevent an exact two-role allocation, and saves a snapshot under `/private/tmp` when applied.

To regenerate the disposable job dataset from scratch, use `node scripts/generate_normal_jobs.js 1000 --replace-all-job-data`. That command removes existing job workflow records, so reserve it for a disposable development database.


## Diagram

![Entity relationship diagram for the job portal database](ER_Diagram.png)

The diagram shows the relationships between companies, recruiters, candidates, jobs, applications, interviews, offers, and hires.
