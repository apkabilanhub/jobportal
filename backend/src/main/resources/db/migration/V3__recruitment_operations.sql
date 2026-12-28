CREATE TABLE company_memberships (
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    permission VARCHAR(20) NOT NULL CHECK (permission IN ('OWNER', 'RECRUITER', 'VIEWER')),
    invited_by UUID NOT NULL REFERENCES accounts(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (company_id, account_id)
);
CREATE INDEX ix_company_members_account ON company_memberships(account_id);

INSERT INTO company_memberships(company_id, account_id, permission, invited_by)
SELECT id, created_by, 'OWNER', created_by FROM companies
ON CONFLICT DO NOTHING;

CREATE TABLE company_reviews (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_text TEXT NOT NULL,
    review_type VARCHAR(16) NOT NULL CHECK (review_type IN ('EMPLOYEE', 'INTERVIEW')),
    job_title VARCHAR(180),
    country VARCHAR(100),
    salary_currency VARCHAR(3),
    annual_salary NUMERIC(14, 2),
    interview_process TEXT,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PUBLISHED', 'REJECTED', 'HIDDEN')),
    moderation_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(company_id, reviewer_id, review_type),
    CHECK ((annual_salary IS NULL AND salary_currency IS NULL) OR (annual_salary >= 0 AND salary_currency IS NOT NULL))
);
CREATE INDEX ix_company_reviews_public ON company_reviews(company_id, status, review_type);
CREATE INDEX ix_company_reviews_salary ON company_reviews(country, job_title, salary_currency) WHERE status = 'PUBLISHED' AND annual_salary IS NOT NULL;

CREATE TABLE user_notifications (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    notification_type VARCHAR(40) NOT NULL,
    title VARCHAR(180) NOT NULL,
    message TEXT NOT NULL,
    related_application_id UUID REFERENCES candidate_applications(id) ON DELETE SET NULL,
    read_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_notifications_account ON user_notifications(account_id, created_at DESC);

CREATE TABLE notification_preferences (
    account_id UUID PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,
    email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    in_app_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    application_updates BOOLEAN NOT NULL DEFAULT TRUE,
    job_alerts BOOLEAN NOT NULL DEFAULT TRUE,
    interview_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE resume_documents (
    id UUID PRIMARY KEY,
    account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    display_name VARCHAR(180) NOT NULL,
    stored_key VARCHAR(200) NOT NULL UNIQUE,
    content_type VARCHAR(120) NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size BETWEEN 1 AND 10485760),
    sha256 VARCHAR(64) NOT NULL,
    extracted_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMPTZ
);
CREATE INDEX ix_resumes_account ON resume_documents(account_id, created_at DESC) WHERE deleted_at IS NULL;

CREATE TABLE audit_events (
    id UUID PRIMARY KEY,
    actor_id UUID REFERENCES accounts(id) ON DELETE SET NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id UUID,
    details TEXT NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_audit_events_created ON audit_events(created_at DESC);
CREATE INDEX ix_audit_events_entity ON audit_events(entity_type, entity_id, created_at DESC);

ALTER TABLE job_postings DROP CONSTRAINT job_postings_status_check;
ALTER TABLE job_postings ADD CONSTRAINT job_postings_status_check
    CHECK (status IN ('OPEN', 'CLOSED', 'DRAFT', 'PENDING_REVIEW', 'REJECTED'));
ALTER TABLE job_postings ADD COLUMN moderation_note TEXT;
