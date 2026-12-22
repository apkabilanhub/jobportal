# Job Portal and Recruitment Database

This project provides a MySQL database for candidate, employer, recruiter, job application, gig, wallet, subscription, device, consultant sourcing, security, and audit workflows.

## Requirements

- MySQL 9 or a compatible MySQL server
- MySQL command-line client

## Clean installation

From the project directory:

```bash
mysql -e "DROP DATABASE IF EXISTS job_portal;"
mysql < sql/01_schema.sql
mysql < sql/02_seed.sql
```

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

Run `CALL refresh_candidate_job_matches();` after changing candidate skills, job skills, or open job details. Results are stored in `candidate_job_matches`.

## React frontend

The `frontend/` directory contains a React job portal that connects to MySQL through an Express API.

```bash
mysql < sql/01_schema.sql
mysql < sql/02_seed.sql

cd frontend
npm run server
npm run dev
```

The API runs at `http://localhost:4000` and the frontend runs at the Vite URL shown in the terminal.

## Production upgrade foundations

- JWT access tokens use a 15-minute lifetime and refresh sessions use a 7-day lifetime.
- Login and API endpoints use rate limiting.
- Helmet headers and explicit CORS origins are enabled.
- Redis caching is used when `REDIS_URL` is configured; the API falls back to direct MySQL queries.
- Resume uploads accept PDF, DOC, and DOCX files up to 5 MB.
- Swagger API documentation is available at `http://localhost:4000/api/docs/`.
- Structured Pino request logs and `/api/metrics` are included for administration.
- Docker Compose starts MySQL, Redis, the API, and the Vite frontend.
- Copy `frontend/.env.example` to `frontend/.env` and replace development secrets before deployment.

## Job Portal hackathon laptop-scale seed

Generate a smoke dataset:

```bash
node scripts/generate_laptop_scale.js --candidates=1000 --jobs=1000 --applications=5000
```

Generate the docket target on a large MySQL instance:

```bash
node scripts/generate_laptop_scale.js --target --batch=1000
```

The target mode requests 1 million candidates, 100 thousand jobs, and 5 million applications. It is not loaded automatically by the test runner.


## Diagram

![Entity relationship diagram for the job portal database](ER_Diagram.png)

The diagram shows the relationships between companies, recruiters, candidates, jobs, applications, interviews, offers, and hires.
