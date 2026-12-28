CREATE TABLE scheduled_interviews (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
    organizer_id UUID NOT NULL REFERENCES accounts(id),
    starts_at TIMESTAMPTZ NOT NULL,
    duration_minutes SMALLINT NOT NULL CHECK (duration_minutes BETWEEN 15 AND 240),
    timezone VARCHAR(80) NOT NULL,
    meeting_url VARCHAR(1000),
    notes TEXT,
    status VARCHAR(16) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED', 'CANCELLED', 'COMPLETED')),
    candidate_response VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (candidate_response IN ('PENDING', 'ACCEPTED', 'DECLINED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_interviews_application ON scheduled_interviews(application_id, starts_at);

CREATE TABLE saved_searches (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    query_text VARCHAR(180),
    country VARCHAR(100),
    city VARCHAR(120),
    employment_type VARCHAR(24),
    work_mode VARCHAR(16),
    salary_min NUMERIC(14, 2),
    salary_max NUMERIC(14, 2),
    currency VARCHAR(3),
    notify_email BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(account_id, name),
    CHECK (salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max)
);
CREATE INDEX ix_saved_search_account ON saved_searches(account_id, created_at DESC);

CREATE TABLE saved_search_matches (
    saved_search_id UUID NOT NULL REFERENCES saved_searches(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    matched_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (saved_search_id, job_id)
);
CREATE INDEX ix_saved_search_matches_job ON saved_search_matches(job_id, matched_at DESC);
