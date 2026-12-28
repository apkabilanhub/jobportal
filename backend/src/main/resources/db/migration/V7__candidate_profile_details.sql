ALTER TABLE candidate_profiles ADD COLUMN portfolio_url VARCHAR(500);
ALTER TABLE candidate_profiles ADD COLUMN profile_public BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE candidate_educations (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES candidate_profiles(account_id) ON DELETE CASCADE,
    institution VARCHAR(200) NOT NULL,
    degree VARCHAR(180) NOT NULL,
    field_of_study VARCHAR(180),
    city VARCHAR(120),
    country VARCHAR(100),
    start_date DATE,
    end_date DATE,
    current_study BOOLEAN NOT NULL DEFAULT FALSE,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
    CHECK (NOT current_study OR end_date IS NULL)
);
CREATE INDEX ix_candidate_educations_account ON candidate_educations(account_id, start_date DESC);

CREATE TABLE candidate_experiences (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES candidate_profiles(account_id) ON DELETE CASCADE,
    employer_name VARCHAR(200) NOT NULL,
    job_title VARCHAR(180) NOT NULL,
    location VARCHAR(180),
    description TEXT,
    start_date DATE NOT NULL,
    end_date DATE,
    is_current_role BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (end_date IS NULL OR end_date >= start_date),
    CHECK (NOT is_current_role OR end_date IS NULL)
);
CREATE INDEX ix_candidate_experiences_account ON candidate_experiences(account_id, start_date DESC);

CREATE TABLE candidate_certifications (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES candidate_profiles(account_id) ON DELETE CASCADE,
    name VARCHAR(180) NOT NULL,
    issuer VARCHAR(180) NOT NULL,
    credential_id VARCHAR(180),
    credential_url VARCHAR(500),
    issued_at DATE,
    expires_at DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (expires_at IS NULL OR issued_at IS NULL OR expires_at >= issued_at)
);
CREATE INDEX ix_candidate_certifications_account ON candidate_certifications(account_id, issued_at DESC);

CREATE TABLE candidate_projects (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES candidate_profiles(account_id) ON DELETE CASCADE,
    name VARCHAR(180) NOT NULL,
    description TEXT,
    project_url VARCHAR(500),
    start_date DATE,
    end_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE INDEX ix_candidate_projects_account ON candidate_projects(account_id, start_date DESC);

CREATE TABLE candidate_project_skills (
    project_id UUID NOT NULL REFERENCES candidate_projects(id) ON DELETE CASCADE,
    skill VARCHAR(100) NOT NULL,
    PRIMARY KEY (project_id, skill)
);
CREATE INDEX ix_candidate_project_skills_skill ON candidate_project_skills(lower(skill));
