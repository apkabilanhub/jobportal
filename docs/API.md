# Talentra API

The existing Express API below runs on port `4000`. The Spring/PostgreSQL platform API is additive and runs on port `8080`; its Swagger UI is at `/swagger-ui.html`. The frontend only switches its public job and company reads to Spring when `VITE_PLATFORM_API_BASE_URL` is set. Authenticated portal workflows still use Express until the cutover is complete.

## Spring platform endpoints

| Group | Routes |
| --- | --- |
| Authentication | `/api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `/email-verification/request`, `/email-verification/confirm`, `/password-reset/request`, `/password-reset/complete` |
| Jobs and companies | `/api/v1/jobs`, `/api/v1/jobs/suggestions`, `/api/v1/companies`, `PUT /api/v1/companies/{id}/profile`, `/api/v1/companies/{id}/members`, `/api/v1/companies/{id}/reviews`, `/api/v1/companies/{id}/intelligence` |
| Applications and interviews | `/api/v1/jobs/{jobId}/applications` (including screening answers), `/api/v1/applications`, `/api/v1/interviews`, `/api/v1/interviews/{id}/calendar` |
| Recruiter workflow | `/api/v1/recruiters/pipeline`, `/api/v1/recruiters/applications/{applicationId}/notes` |
| Candidate tools | `/api/v1/candidates/me/profile`, `/api/v1/candidates/me/profile/details`, `/api/v1/recruiters/candidates`, `/api/v1/recommendations/jobs`, `/api/v1/saved-searches`, `/api/v1/resumes` |
| Notifications and privacy | `/api/v1/notifications`, `/api/v1/notifications/preferences`, `/api/v1/accounts/me/export`, `/api/v1/accounts/me/consents` |
| Admin | `/api/v1/admin/overview`, `/api/v1/admin/users`, `/api/v1/admin/jobs/pending`, `/api/v1/admin/reviews/pending`, `/api/v1/admin/reports/pending`, `/api/v1/admin/audit` |
| AI | `/api/v1/ai/jobs/{id}/match`, `/api/v1/ai/jobs/summary`, `/api/v1/ai/resume-analysis`, `/api/v1/ai/interview-questions` |

Full route details and Spring setup are in [backend/README.md](../backend/README.md).

## Public endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Database and service health |
| GET | `/api/stats` | Public platform counts |
| GET | `/api/jobs` | Search open jobs |
| GET | `/api/search/jobs` | Elasticsearch search with MySQL fallback |
| GET | `/api/companies` | Company directory and open-role counts |
| GET | `/api/companies/:companyId` | Company overview, offices and open roles by type |
| GET | `/api/jobs/:jobId` | Individual open job details |
| GET | `/api/gigs` | Open gig requests |
| GET | `/api/roles` | Available account roles |
| GET | `/api/docs` | Swagger UI |

## Authentication

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/register` | Create candidate, employer, recruiter, or consultant account |
| POST | `/api/auth/refresh` | Rotate refresh token and issue access token |
| POST | `/api/auth/logout` | Revoke refresh session |
| POST | `/api/auth/password-reset/request` | Create reset token and send email when SMTP is configured |
| POST | `/api/auth/password-reset/complete` | Set a new password |
| GET | `/api/auth/me` | Return authenticated account |

Access-protected endpoints require `Authorization: Bearer <access-token>`.

## Candidate endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/profile` | Get candidate profile |
| PUT | `/api/profile` | Update candidate profile |
| GET | `/api/resume` | Get resume versions |
| GET | `/api/resume/:resumeId/download` | Download a private resume as its owner, an authorized employer/recruiter on the application, or an administrator |
| POST | `/api/resume` | Save resume link |
| POST | `/api/resume/upload` | Upload a private PDF, DOC, or DOCX resume |
| GET | `/api/saved` | List saved jobs |
| POST | `/api/saved` | Save a job |
| DELETE | `/api/saved/:jobId` | Remove a saved job |
| POST | `/api/applications` | Submit application |
| PATCH | `/api/applications/:applicationId/withdraw` | Withdraw application |
| GET | `/api/applications/:applicationId/timeline` | Get dated status events for the candidate’s application |
| GET | `/api/career-roadmap?role=<title>` | Compare role-wide skills across open listings with the candidate profile and return learning steps without company-specific roadmap data |
| GET | `/api/candidates/:candidateId/matches` | Calculate candidate-job matches |
| POST | `/api/gigs/:gigId/applications` | Apply for a gig |

## Recruiter and employer endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/api/jobs` | Publish a job |
| GET | `/api/candidates` | Browse candidate directory |
| GET | `/api/recruiter/dashboard` | Recruiter application-stage counts and assigned jobs |
| GET | `/api/applications` | Browse applications |
| PATCH | `/api/applications/:applicationId/status` | Update application status |
| POST | `/api/recruiter/applications/:applicationId/notes` | Add private note |
| POST | `/api/recruiter/applications/:applicationId/interviews` | Schedule interview |
| PATCH | `/api/recruiter/applications/bulk-status` | Update several applications |

## Consultant, billing, and administration

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/consultant/sourcing` | List assigned sourcing requests |
| POST | `/api/consultant/sourcing/:sourcingId/shortlist` | Shortlist candidate |
| GET | `/api/wallet` | Get wallet balance and ledger |
| GET | `/api/subscriptions` | Get plans and assignments |
| POST | `/api/subscriptions` | Activate a plan |
| POST | `/api/payments/create-order` | Create Stripe or demo payment order |
| POST | `/api/payments/webhook` | Process verified Stripe or demo webhook |
| GET | `/api/admin/overview` | Administration statistics |
| GET | `/api/admin/users` | List users |
| PATCH | `/api/admin/users/:userId/role` | Change user role |
| GET | `/api/metrics` | Runtime metrics |

## Errors

Errors use a JSON body with an `error` field. Validation errors return `400`, authentication errors return `401`, authorization errors return `403`, missing resources return `404`, conflicts return `409`, and server failures return `500`.
