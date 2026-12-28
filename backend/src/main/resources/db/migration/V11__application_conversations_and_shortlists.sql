CREATE TABLE application_messages (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
    sender_id UUID NOT NULL REFERENCES accounts(id),
    message_text VARCHAR(3000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_application_messages_thread ON application_messages(application_id, created_at, id);

CREATE TABLE recruiter_shortlists (
    id UUID PRIMARY KEY,
    recruiter_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    application_id UUID NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (recruiter_id, application_id)
);
CREATE INDEX ix_recruiter_shortlist_account ON recruiter_shortlists(recruiter_id, created_at DESC);
