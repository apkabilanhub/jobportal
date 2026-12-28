CREATE TABLE candidate_match_preferences (
    account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    skills SMALLINT NOT NULL CHECK (skills BETWEEN 0 AND 100),
    experience SMALLINT NOT NULL CHECK (experience BETWEEN 0 AND 100),
    education SMALLINT NOT NULL CHECK (education BETWEEN 0 AND 100),
    location SMALLINT NOT NULL CHECK (location BETWEEN 0 AND 100),
    salary SMALLINT NOT NULL CHECK (salary BETWEEN 0 AND 100),
    activity SMALLINT NOT NULL CHECK (activity BETWEEN 0 AND 100),
    CHECK (skills + experience + education + location + salary + activity > 0)
);
CREATE TABLE saved_jobs (
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    job_id UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    saved_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, job_id)
);
