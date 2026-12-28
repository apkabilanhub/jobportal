CREATE TABLE accounts (
    id UUID PRIMARY KEY,
    email VARCHAR(320) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    full_name VARCHAR(160) NOT NULL,
    role VARCHAR(24) NOT NULL CHECK (role IN ('CANDIDATE', 'RECRUITER', 'ADMIN')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    email_verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_accounts_email UNIQUE (email)
);

CREATE TABLE refresh_sessions (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_refresh_sessions_account ON refresh_sessions(account_id, expires_at);

CREATE TABLE companies (
    id UUID PRIMARY KEY,
    name VARCHAR(180) NOT NULL,
    slug VARCHAR(200) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    website VARCHAR(500),
    industry VARCHAR(120),
    headquarters_country VARCHAR(100),
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID NOT NULL REFERENCES accounts(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE job_postings (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES companies(id),
    recruiter_id UUID NOT NULL REFERENCES accounts(id),
    title VARCHAR(180) NOT NULL,
    description TEXT NOT NULL,
    responsibilities TEXT,
    city VARCHAR(120),
    region VARCHAR(120),
    country VARCHAR(100) NOT NULL,
    currency VARCHAR(3) NOT NULL,
    salary_min NUMERIC(14, 2),
    salary_max NUMERIC(14, 2),
    experience_min_years SMALLINT,
    experience_max_years SMALLINT,
    employment_type VARCHAR(24) NOT NULL CHECK (employment_type IN ('FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE')),
    work_mode VARCHAR(16) NOT NULL CHECK (work_mode IN ('REMOTE', 'HYBRID', 'ONSITE')),
    status VARCHAR(16) NOT NULL CHECK (status IN ('OPEN', 'CLOSED', 'DRAFT', 'PENDING_REVIEW')),
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max),
    CHECK (experience_min_years IS NULL OR experience_max_years IS NULL OR experience_min_years <= experience_max_years)
);
CREATE INDEX ix_jobs_discovery ON job_postings(status, country, created_at DESC);
CREATE INDEX ix_jobs_company ON job_postings(company_id, status);
CREATE INDEX ix_jobs_salary ON job_postings(currency, salary_min, salary_max);

CREATE TABLE job_skills (
    job_id UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    skill VARCHAR(100) NOT NULL,
    PRIMARY KEY (job_id, skill)
);
CREATE INDEX ix_job_skills_skill ON job_skills(lower(skill));

CREATE TABLE candidate_applications (
    id UUID PRIMARY KEY,
    job_id UUID NOT NULL REFERENCES job_postings(id),
    candidate_id UUID NOT NULL REFERENCES accounts(id),
    cover_letter TEXT,
    status VARCHAR(24) NOT NULL CHECK (status IN ('SUBMITTED', 'IN_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED', 'WITHDRAWN')),
    decision_note TEXT,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_candidate_job_application UNIQUE (job_id, candidate_id)
);
CREATE INDEX ix_applications_candidate ON candidate_applications(candidate_id, applied_at DESC);
CREATE INDEX ix_applications_job_status ON candidate_applications(job_id, status, applied_at DESC);
