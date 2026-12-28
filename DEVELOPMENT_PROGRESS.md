# Talentra development progress

This file tracks implementation of the supplied global marketplace brief. The project is being upgraded in-place; the existing React/Vite/Express/MySQL portal remains available while Spring/PostgreSQL modules are implemented and verified.

## Current architecture

- Existing portal: React 19, Vite, Express API, and MySQL. The UI is still JavaScript-first; a TypeScript entrypoint and typed Spring API client are present.
- New platform backend: Java 21, Spring Boot 3, Spring Security/JWT, Spring Data JPA, Flyway, PostgreSQL, and OpenAPI. It is a modular monolith.
- Local files: private filesystem adapter by default; S3-compatible adapter is available when configured.
- Existing portal: `http://localhost:5173` with Express at `http://localhost:4000`.

## Completed and tested

- Authentication, refresh rotation, account activation, email verification/password-reset flows, consent records, export, and anonymizing deletion.
- Company membership and verification, job moderation and duplicate protection, search/autocomplete, applications, reviews, fraud reports, audit events, and admin summary counts.
- Structured candidate profiles with education, experience, certifications, projects, portfolio, profile visibility, calculated completion, and privacy-safe recruiter search.
- Employer company profile fields for size, founding year, culture, benefits, and website; configurable job screening questions and validated, stored application answers.
- Recruiter pipeline summaries by status and job, plus company-authorized recruiter-only application notes.
- Matching/recommendations, private PDF/DOCX resume storage and text extraction, saved-search alerts, notifications, interview scheduling/reminders, and ICS downloads.
- Nine Spring MockMvc integration tests; frontend suite (42 tests); frontend typecheck/build/lint. PostgreSQL validation and live checks were completed through V6. V7 through V9 passed the H2-backed integration suite; PostgreSQL validation remains pending.
- A PostgreSQL backup script is available; restore rehearsal remains pending.

## In progress

- Structured resume extraction and candidate review/edit flow.

## Remaining roadmap

1. Structured resume extraction and a candidate review/edit flow.
2. Gig projects, proposals, contracts, and milestones in Spring/PostgreSQL.
3. Authorized messaging and real-time WebSocket delivery.
4. Weighted matching configuration, application-activity recommendations, skill-gap explanations, and automated screening.
5. Connect authenticated frontend workflows to Spring; preserve existing gig, wallet, consultant, and payment modules during migration.
6. Currency/location providers, external SMTP/OpenAI/S3 verification, restore rehearsal, security/performance checks, and Azure deployment preparation.
7. Reconcile and migrate existing MySQL records only after a backup and disposable restore rehearsal.

## Current limits

- Public browsing can use Spring through `VITE_PLATFORM_API_BASE_URL`; authenticated portal workflows still use Express/MySQL.
- The Spring API additions are not yet wired into authenticated React workflows.
- Resume parsing currently extracts text, not verified structured education/work/skill records.
- V7, V8, and V9 need validation against PostgreSQL; current tests create their schema in H2.
- Live Google login/calendar, real-time messaging, payment settlement, external providers, Docker Compose, and Azure hosting have not been verified in this workspace.
- Relevance sorting and currency/location conversion are still pending.

See [the detailed platform checklist](docs/PLATFORM_IMPLEMENTATION_STATUS.md) and [API guide](backend/README.md) for endpoint and test details.
