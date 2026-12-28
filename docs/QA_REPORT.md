# Project verification

## Results

| Check | Result |
| --- | --- |
| Frontend lint and TypeScript checks | Passed |
| Production frontend build | Passed |
| Frontend and API suite with marketplace integration enabled | 98 passed, 5 skipped |
| Listing trust integration, run separately | 1 passed |
| Dashboard integration, run separately | 4 passed |
| MySQL validation scripts | 17 passed |
| Spring backend tests | 9 passed |
| Live local HTTP dashboard checks | 45 passed |
| MySQL logical backup and isolated restore | Passed |
| Board worker import and removal with a mocked feed | Passed |
| Azure staging Bicep compilation | Passed |

The trust and dashboard integration tests are excluded from the default suite because they change seeded records. They were run separately against a disposable database. The Phase 1 and Phase 3 rollout guide is in [PHASE_1_3_ROLLOUT.md](PHASE_1_3_ROLLOUT.md).

The MySQL checks used a disposable local database with the project schema, seed data and migrations. The schema was also initialized a second time to verify the reset path. Spring tests used H2.

## Dashboard coverage

Navigation smoke tests cover candidate, recruiter, employer, administrator and consultant workspaces. They exercise the candidate account pages, recruitment pages, wallet, subscriptions and role-specific dashboards. These tests use simulated API responses. Separate API integration tests run against MySQL.

Dashboard checks also cover partial workspace failures and retry, upcoming interviews, recruiting filters, reviewed bulk updates, notification read ownership, consultant shortlist duplicates and administrator role changes. The live HTTP smoke suite checks the five roles against a disposable API and database.

## Fixes

- Preserve independently loaded dashboard data when another widget fails and provide a retry.
- Record application status history once, apply bulk updates atomically and persist candidate notifications.
- Rotate refresh tokens repeatedly, invalidate old access after role or password changes and provision role profiles when administrators change roles.
- Add searchable assigned jobs, sourcing requests and user accounts, plus review steps for bulk and role changes.

- Refresh expired Spring portal sessions once and return to sign in when refresh fails.
- Load wallet and subscription data for every signed-in role.
- Avoid requesting application data for consultants, whose accounts cannot access that endpoint.
- Clear workspace state on sign-out or session expiry and scope profile drafts to the signed-in user.
- Prevent an in-flight refresh from restoring a signed-out session.
- Open the interview workspace from the candidate dashboard interview count.
- Preserve browser keyboard shortcuts.
- Include the location lookup table and stored procedures in schema reset.
- Remove the unused Vite starter stylesheet and three unreferenced starter assets.
- Run the complete SQL and Spring suites in CI and align Docker’s MySQL initialization with the tested SQL sequence.
- Add live HTTP dashboard checks and regression tests for sign-out during refresh and profile draft isolation.

## Limits

The local portal and API started and the health endpoint responded in the previous run. A visual browser walkthrough could not be completed because browser access was unavailable and Safari accessibility access timed out. Navigation smoke tests do not verify real browser layout or responsiveness. External payment, email and calendar providers and Azure hosting were not tested live. Docker image builds could not be verified locally because Docker is unavailable.

## Repeat checks

Run the following from the repository root.

```sh
npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run build
npm test
npm run test:backend
```

The API tests require a seeded MySQL database. Enable the marketplace integration tests with `RUN_MARKETPLACE_INTEGRATION=1`.

Run the mutating dashboard integration separately with `RUN_DASHBOARD_INTEGRATION=1 npm --prefix frontend test -- tests/dashboardIntegration.test.js` against a disposable seeded database.

Run `bash tests/run_all_tests.sh` to create and remove a uniquely named test schema. Configure the connection using `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER` and `MYSQL_PASSWORD` as needed. The account needs permission to create and drop schemas. Never run `sql/01_schema.sql` directly against a database containing data you need.

For a running API connected to a disposable seeded database, run `SMOKE_BASE_URL=http://127.0.0.1:4000 npm run smoke:http`. The smoke test signs in and out of the seeded demo accounts and checks dashboard endpoints.
