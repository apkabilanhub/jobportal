# Platform implementation status

This checklist follows the supplied Global Job Portal brief. It reports only functionality present in the repository. External provider calls and production deployment are not marked complete without credentials and a live environment.

## Implemented in the Spring API

- [x] Candidate and recruiter registration and login with BCrypt password hashing.
- [x] JWT access tokens, hashed refresh-token storage, refresh rotation, logout revocation, email-verification requests, and password-reset requests.
- [x] Role checks for candidate, recruiter, company-team, and administrator operations; admin account activation/deactivation.
- [x] Candidate profiles with skills, location, experience, remote, and salary preferences.
- [x] Normalized education, experience, certification, and project records; portfolio; candidate-controlled recruiter visibility; completion score; and privacy-safe recruiter profile search.
- [x] Company creation, verification, owner/recruiter membership, company reviews, moderation, and salary summaries with a three-report minimum.
- [x] Recruiter-managed company profile details for company size, founding year, culture, benefits, industry, website, and headquarters.
- [x] Job creation, editing, soft close, salary and experience validation, expiration, employer duplicate detection, and admin review queue.
- [x] Job screening questions with text, yes/no, and single-choice types; required-answer and option validation; application answer storage with question snapshots.
- [x] Recruiter pipeline summaries by job and status, and recruiter-only application notes restricted to assigned recruiters and company team members.
- [x] Public job search by title, description, company, skill, country, city, currency, salary range, experience range, employment type, and work mode, with pagination and date/title/salary sorting.
- [x] Job autocomplete suggestions for role, company, and city.
- [x] Application submission, duplicate application blocking, candidate and company-team recruiter access, status transitions, and candidate withdrawal.
- [x] Resume PDF/DOCX upload, file signature checks, size limit, private local/S3-compatible storage adapters, text extraction, version history, owner deletion, and application-authorized recruiter downloads.
- [x] Explainable skills match scores and baseline role, location, experience, and salary recommendations.
- [x] In-app notifications, configured email delivery hooks, per-user delivery preferences, saved-search job alerts, and one-time interview reminders.
- [x] Interview scheduling, candidate acceptance/decline, cancellation, access-controlled calendar invite download, and reminder delivery.
- [x] Admin account and company controls, pending job and review moderation, content-fraud reporting, basic platform counts, and audit browsing.
- [x] Account export, anonymizing deletion, consent history, and cleanup of notifications, saved searches, resumes, tokens, preferences, reviews, and reports.
- [x] OpenAI job summaries, resume-analysis requests, and interview-question requests. Calls require `OPENAI_API_KEY` and were not sent to an external provider here.
- [x] Swagger/OpenAPI, request validation, and shared API error handling.
- [x] Nine JUnit/MockMvc integration tests covering auth, privacy, resumes, company profiles, screening questions, applications, saved searches, interviews, reminders, reports, admin access, and service health.
- [x] Six initial Flyway migrations and Hibernate schema validation against a temporary PostgreSQL 16 database. V7 through V9 passed the H2-backed integration suite; PostgreSQL validation of those latest migrations is pending.
- [x] Live local HTTP checks against PostgreSQL for registration, company/job creation, saved-search matching, duplicate-job rejection, suggestions, application submission, interview scheduling, and calendar download.

## Remaining work

- [ ] Add recruiter shortlists and candidate comparison.
- [ ] Validate V7, V8, and V9 against PostgreSQL 16.
- [ ] Add relevance-based global sorting.
- [ ] Add currency conversion and location/country data providers.
- [ ] Extract structured skills, education, work history, and certification fields from resumes; current parsing stores extracted text only.
- [ ] Personalize recommendations with saved searches and application activity, and add candidate controls for recommendation weights.
- [ ] Test real SMTP, OpenAI, and S3-compatible accounts. Their adapters/endpoints are configured, but provider behavior has not been verified with credentials.
- [ ] Add Google/Microsoft calendar synchronization; the API currently generates ICS downloads.
- [ ] Add licensed job-feed integration, broader performance/security testing, and operational alerting.
- [x] Add a PostgreSQL custom-format backup script with catalog verification and a SHA-256 sidecar.
- [ ] Verify backup restore into a disposable PostgreSQL database and schedule retention/monitoring.
- [ ] Migrate the complete portal frontend and authenticated workflows from the current Express/MySQL API to the Spring/PostgreSQL API. The typed client currently supports public browsing; existing authenticated pages still use Express.
- [ ] Plan and verify the existing MySQL-to-PostgreSQL data cutover, then deploy a provisioned PostgreSQL service and production application.

## Cutover note

`backend/` is additive. The current React/Vite/Express/MySQL app remains the running portal, and its existing database must be preserved until a validated data migration and backup/restore path are ready. The new Spring API can run locally when PostgreSQL is available. Docker is not installed in this workspace, so Compose deployment was not exercised.
