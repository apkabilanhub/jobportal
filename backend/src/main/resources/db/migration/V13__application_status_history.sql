CREATE TABLE application_status_history (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
    previous_status VARCHAR(24),
    status VARCHAR(24) NOT NULL,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_application_status_history ON application_status_history(application_id, changed_at, id);
INSERT INTO application_status_history(id, application_id, status, changed_at)
SELECT id, id, 'SUBMITTED', applied_at FROM candidate_applications;
INSERT INTO application_status_history(id, application_id, previous_status, status, changed_at)
SELECT md5(id::text || ':current-status')::uuid, id, 'SUBMITTED', status, updated_at
FROM candidate_applications WHERE status <> 'SUBMITTED';
