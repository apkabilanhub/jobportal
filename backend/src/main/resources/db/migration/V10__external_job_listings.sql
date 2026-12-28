ALTER TABLE job_postings
    ADD COLUMN source_name VARCHAR(80),
    ADD COLUMN external_id VARCHAR(150),
    ADD COLUMN source_url VARCHAR(2048),
    ADD COLUMN apply_url VARCHAR(2048),
    ADD COLUMN source_location VARCHAR(200),
    ADD CONSTRAINT ck_job_source_complete CHECK (
        (source_name IS NULL AND external_id IS NULL AND source_url IS NULL AND apply_url IS NULL)
        OR (source_name IS NOT NULL AND external_id IS NOT NULL AND source_url IS NOT NULL AND apply_url IS NOT NULL)
    ),
    ADD CONSTRAINT uq_job_external_source UNIQUE (source_name, external_id);
