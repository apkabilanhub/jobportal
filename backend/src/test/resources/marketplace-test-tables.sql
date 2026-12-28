CREATE TABLE IF NOT EXISTS candidate_match_preferences (
    account_id UUID PRIMARY KEY, skills SMALLINT NOT NULL, experience SMALLINT NOT NULL,
    education SMALLINT NOT NULL, location SMALLINT NOT NULL, salary SMALLINT NOT NULL, activity SMALLINT NOT NULL
);
CREATE TABLE IF NOT EXISTS saved_jobs (
    account_id UUID NOT NULL, job_id UUID NOT NULL, saved_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (account_id, job_id)
);
CREATE TABLE IF NOT EXISTS application_status_history (
    id UUID PRIMARY KEY, application_id UUID NOT NULL, previous_status VARCHAR(24), status VARCHAR(24) NOT NULL,
    changed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
