# Talentra Spring API

The Java 21 / Spring Boot API uses PostgreSQL and Flyway. It is being introduced alongside the current Express/MySQL API while the full frontend and data cutover is completed.

## Run locally

Start PostgreSQL with database `talentra`, user `talentra`, and a local password. Then run:

```sh
cd backend
export DATABASE_URL=jdbc:postgresql://localhost:5432/talentra
export DATABASE_USERNAME=talentra
export DATABASE_PASSWORD=your-local-password
export JWT_SECRET='replace-this-with-at-least-32-random-bytes'
mvn spring-boot:run
```

Flyway applies all nine migrations at startup. Hibernate validates the resulting schema. There is no production seed data.

The integration suite uses H2 in PostgreSQL compatibility mode:

```sh
mvn -f backend/pom.xml test
```

The API listens on `http://localhost:8080`; Swagger UI is at `/swagger-ui.html`, and OpenAPI JSON is at `/api-docs`.

## API groups

- Auth: `POST /api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `/email-verification/request`, `/email-verification/confirm`, `/password-reset/request`, and `/password-reset/complete`.
- Companies: `GET /api/v1/companies`, `GET /api/v1/companies/{id}`, `POST /api/v1/companies`, recruiter profile editing at `PUT /api/v1/companies/{id}/profile`, recruiter membership at `POST /api/v1/companies/{id}/members`, reviews at `POST /api/v1/companies/{id}/reviews`, and public company intelligence at `GET /api/v1/companies/{id}/intelligence`.
- Jobs: `GET /api/v1/jobs` supports query, city, country, currency, salary, experience range, employment type, work mode, skills, pagination, and date/title/salary sorting. `GET /api/v1/jobs/suggestions` returns role/company/location suggestions. Recruiters use `POST`, `PUT`, and `DELETE /api/v1/jobs/{id}`; duplicate active roles are rejected.
- Applications: `POST /api/v1/jobs/{jobId}/applications`, `GET /api/v1/applications`, `PATCH /api/v1/applications/{id}/status`, and `PATCH /api/v1/applications/{id}/withdraw`.
- Candidate profiles and recommendations: `GET/PUT /api/v1/candidates/me/profile`, structured detail replacement at `PUT /api/v1/candidates/me/profile/details`, recruiter search/detail at `GET /api/v1/recruiters/candidates` and `GET /api/v1/recruiters/candidates/{candidateId}`, `GET /api/v1/recommendations/jobs`, and `POST /api/v1/ai/jobs/{id}/match`.
- Employer workflow additions: `PUT /api/v1/companies/{id}/profile` updates company size, founding year, culture, benefits, industry, website, and headquarters. Job create/update accepts text, yes/no, and single-choice screening questions; applications submit validated answers that are returned to authorized recruiters. Recruiters can get a pipeline summary at `GET /api/v1/recruiters/pipeline` and manage internal application notes at `GET/POST /api/v1/recruiters/applications/{applicationId}/notes`.
- Saved searches: `GET/POST /api/v1/saved-searches`, `DELETE /api/v1/saved-searches/{id}`. New matching roles create in-app alerts; each search can disable email delivery.
- Resumes: upload at `POST /api/v1/resumes`, list at `GET /api/v1/resumes`, download at `GET /api/v1/resumes/{id}/download`, extracted text at `GET /api/v1/resumes/{id}/parsed`, and delete at `DELETE /api/v1/resumes/{id}`.
- Notifications: `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, and `GET/PUT /api/v1/notifications/preferences`.
- Interviews: `GET /api/v1/interviews`, `POST /api/v1/interviews/applications/{applicationId}`, `PATCH /api/v1/interviews/{id}/response`, `PATCH /api/v1/interviews/{id}/cancel`, and `GET /api/v1/interviews/{id}/calendar`.
- Privacy and consent: `GET /api/v1/accounts/me/export`, `DELETE /api/v1/accounts/me`, and `GET/PUT /api/v1/accounts/me/consents`.
- Admin: `GET /api/v1/admin/overview`, `/users`, `/jobs/pending`, `/reviews/pending`, `/reports/pending`, `/audit`, with protected activation, moderation, report review, and company verification operations.
- AI provider endpoints: `POST /api/v1/ai/jobs/summary`, `/resume-analysis`, and `/interview-questions`; these need `OPENAI_API_KEY`.

Passwords use BCrypt. Access JWTs expire after 15 minutes by default. Refresh tokens are random opaque values stored only as SHA-256 hashes and rotated on refresh. The `prod` profile requires verified email, admin job moderation, SMTP, and S3-compatible storage configuration.

## Limits and integration status

Resume upload accepts PDF and DOCX up to 10 MB and stores extracted text. Structured education/work/certification extraction is not implemented. Local private storage was exercised in tests; the S3-compatible adapter requires credentials and has not been tested against a live bucket. OpenAI and SMTP provider calls also require credentials and were not exercised. Interview calendar support currently produces ICS files.

The Spring API has nine MockMvc integration tests. PostgreSQL validation and live HTTP checks were completed through the first six Flyway migrations; V7 through V9 passed the H2-backed integration suite and still need PostgreSQL validation. Email delivery is best-effort; SMTP health checks are opt-in with `MAIL_HEALTH_ENABLED=true`, so an optional mail outage does not report the core API as down by default. The existing portal frontend still uses Express/MySQL for authenticated workflows; its typed Spring client currently covers public jobs and companies. The MySQL-to-PostgreSQL data cutover and production deployment remain pending.
