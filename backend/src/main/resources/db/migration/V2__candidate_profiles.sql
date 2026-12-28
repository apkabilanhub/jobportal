CREATE TABLE candidate_profiles (
    account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    headline VARCHAR(180),
    summary TEXT,
    city VARCHAR(120),
    country VARCHAR(100),
    experience_years SMALLINT CHECK (experience_years IS NULL OR experience_years >= 0),
    remote_preferred BOOLEAN NOT NULL DEFAULT FALSE,
    desired_currency VARCHAR(3),
    desired_salary_min NUMERIC(14, 2),
    desired_salary_max NUMERIC(14, 2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (desired_salary_min IS NULL OR desired_salary_max IS NULL OR desired_salary_min <= desired_salary_max)
);

CREATE TABLE candidate_profile_skills (
    account_id UUID NOT NULL REFERENCES candidate_profiles(account_id) ON DELETE CASCADE,
    skill VARCHAR(100) NOT NULL,
    PRIMARY KEY (account_id, skill)
);
CREATE INDEX ix_candidate_profile_skills_skill ON candidate_profile_skills(lower(skill));
