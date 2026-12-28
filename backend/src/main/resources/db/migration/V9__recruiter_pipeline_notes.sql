CREATE TABLE recruiter_application_notes (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
    recruiter_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    note_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_recruiter_notes_application ON recruiter_application_notes(application_id, created_at);
CREATE INDEX ix_recruiter_notes_author ON recruiter_application_notes(recruiter_id, created_at DESC);
