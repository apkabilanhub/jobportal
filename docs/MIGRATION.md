# Database Migration Strategy

The repository currently uses `sql/01_schema.sql` and `sql/02_seed.sql` for clean installation. For production rollout, use versioned migrations rather than applying the full schema repeatedly.

The additive Spring API has a PostgreSQL Flyway sequence in `backend/src/main/resources/db/migration` (currently V1–V14). Those migrations define the target schema. Keep the current MySQL database until a mapped data export/import, reconciliation, backup, and restore rehearsal has been completed.

## Migration rules

1. Every schema change gets a numbered forward migration.
2. Migrations are immutable after deployment.
3. Destructive changes use an expand-and-contract sequence.
4. Seed data is separated from schema migration.
5. Backward-compatible application changes deploy before database removals.
6. A rollback or restore plan is recorded for every production migration.

## Recommended tool

Use Flyway or Liquibase with a dedicated migration service account. The migration tool should:

- Acquire a lock before applying migrations.
- Validate checksums.
- Record applied versions.
- Run in a transaction when the database engine supports it.
- Reject unknown or modified migration files.

## Rollout sequence

1. Create a database backup.
2. Apply forward migrations.
3. Deploy the compatible application version.
4. Run smoke tests.
5. Observe metrics and error rates.
6. Remove old columns or tables only after the compatibility window ends.

## Local development

For a clean local database:

```bash
mysql -e "DROP DATABASE IF EXISTS job_portal;"
mysql < sql/01_schema.sql
mysql < sql/02_seed.sql
```

## Existing local databases

The matching procedure update is in `sql/03_matching_procedures.sql`. Demo job descriptions are in `sql/04_demo_job_details.sql` and the older profile summary update is in `sql/05_company_profiles.sql`. The clean seed includes 500 real-company profiles and 1000 evenly distributed sample roles. For an existing demo database, use `node scripts/updateCompanyProfiles.js` to review the safe plan, then add `--apply` to update it. This path preserves application-linked jobs and refuses to continue if an exact 2-role-per-company allocation is not safe.

Company offices, job types, application history and candidate skills use existing tables. Career roadmap checklist progress is stored in the browser.

Apply `sql/06_marketplace_features.sql`, `sql/07_marketplace_matching.sql` and `sql/08_calendar_sync.sql` to an existing compatible MySQL installation in order, skipping versions already applied. See [marketplace upgrades](MARKETPLACE_UPGRADES.md) for details.

## PostgreSQL rehearsal

`scripts/planPostgresMigration.js` reads a consistent MySQL snapshot and reports mapped marketplace records. It requires explicit mappings to **existing** PostgreSQL accounts. It never writes to either database. The generated SQL checks target account roles and ends with `ROLLBACK` so it can be exercised on a disposable PostgreSQL database after Flyway runs. The output contains personal data. Store and dispose of it according to your data handling rules.

The planner covers companies, jobs including external application links, applications and status history, candidate profiles and history, interviews, messages, shortlists, notes, saved jobs, matching preferences, eligible alerts, notifications and consent records. Fractional experience and salary without a known currency are reported for review. Education completion years are retained in the description. Disabled alerts and alerts with unmapped categories require separate review.

Use a mapping file like the following, replacing all IDs and reviewing each default. The company and candidate keys are MySQL IDs. `recruiterById` keys are MySQL recruiter IDs. Setting `useCompanyOwnerForJobs` assigns jobs without a recruiter mapping to the mapped company owner. The owner must be an existing PostgreSQL recruiter account.

```json
{
  "companyOwnerById": {"1":"11111111-1111-4111-8111-111111111111"},
  "recruiterById": {},
  "candidateById": {"1":"22222222-2222-4222-8222-222222222222"},
  "accountByUserId": {"12":{"id":"22222222-2222-4222-8222-222222222222","role":"CANDIDATE"}},
  "useCompanyOwnerForJobs": true,
  "useJobRecruiterForInterviews": true,
  "alertLocationAsCity": false,
  "publishMigratedProfiles": false,
  "resumeFilesById": {},
  "jobDefaults": {"country":"India","currency":"INR","workMode":"ONSITE"},
  "jobOverrides": {},
  "employmentTypeMap": {"Full-time":"FULL_TIME"},
  "jobStatusMap": {"OPEN":"OPEN","CLOSED":"CLOSED"},
  "applicationStatusMap": {"APPLIED":"SUBMITTED"}
}
```

```bash
node scripts/planPostgresMigration.js mapping.json new-rehearsal.sql
psql -v ON_ERROR_STOP=1 -f new-rehearsal.sql
```

Set the existing MySQL connection environment variables for the first command and point `psql` at a disposable PostgreSQL database for the second. The planner refuses to create a file when mappings are missing or active jobs duplicate one another. `--allow-partial` explicitly permits a partial rehearsal. Output files must be new. Per-job overrides can supply `city`, `region`, `country`, `currency`, `workMode`, `employmentType` and `status`. Map every source application status used in history as well as the current status. `accountByUserId` maps MySQL user IDs to PostgreSQL account IDs and roles.

To stage resume files, provide authorized local PDF or DOCX paths in `resumeFilesById`, keyed by MySQL resume ID. Run the planner with `--stage-resumes` to copy mapped files into a new `<output>.files` directory and include their metadata in the SQL. The planner never retrieves external resume URLs. Application attachments are linked when the source URL matches a staged resume for that candidate. Files must be transferred to the configured Spring document store as a separate, reviewed step before a real import.

Account creation, credentials, active sessions, legacy payments, gigs, wallets, consultant workflows and other legacy modules require separate decisions. The report lists counts for selected separately handled tables. Validate counts, relationships and the target application on a disposable copy before designing a production cutover. The generated SQL is deliberately rollback-only.
