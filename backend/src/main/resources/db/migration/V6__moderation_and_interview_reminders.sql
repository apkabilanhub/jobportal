ALTER TABLE scheduled_interviews ADD COLUMN reminder_sent_at TIMESTAMPTZ;

ALTER TABLE job_postings ADD COLUMN duplicate_key VARCHAR(32);
UPDATE job_postings
SET duplicate_key = md5(lower(company_id::text) || '|' || lower(btrim(title)) || '|'
    || lower(btrim(coalesce(city, ''))) || '|' || lower(btrim(country)));
WITH active_duplicates AS (
    SELECT id, row_number() OVER (
        PARTITION BY lower(company_id::text), lower(btrim(title)), lower(btrim(coalesce(city, ''))), lower(btrim(country))
        ORDER BY created_at, id
    ) AS row_number
    FROM job_postings
    WHERE status IN ('OPEN', 'DRAFT', 'PENDING_REVIEW')
)
UPDATE job_postings job
SET duplicate_key = md5(job.duplicate_key || '|' || job.id::text)
FROM active_duplicates duplicate
WHERE duplicate.id = job.id AND duplicate.row_number > 1;
ALTER TABLE job_postings ALTER COLUMN duplicate_key SET NOT NULL;
CREATE UNIQUE INDEX ux_job_postings_active_duplicate ON job_postings(duplicate_key)
    WHERE status IN ('OPEN', 'DRAFT', 'PENDING_REVIEW');

CREATE TABLE content_reports (
    id UUID PRIMARY KEY,
    reporter_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    subject_type VARCHAR(16) NOT NULL CHECK (subject_type IN ('JOB', 'COMPANY', 'ACCOUNT')),
    subject_id UUID NOT NULL,
    category VARCHAR(40) NOT NULL,
    details TEXT NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACTIONED', 'DISMISSED')),
    reviewed_by UUID REFERENCES accounts(id) ON DELETE SET NULL,
    review_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMPTZ
);
CREATE INDEX ix_content_reports_review_queue ON content_reports(status, created_at);
CREATE UNIQUE INDEX ux_content_reports_pending ON content_reports(reporter_id, subject_type, subject_id)
    WHERE status = 'PENDING';
