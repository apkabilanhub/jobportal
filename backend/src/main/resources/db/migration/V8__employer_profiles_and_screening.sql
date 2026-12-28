ALTER TABLE companies
    ADD COLUMN employee_count_range VARCHAR(40),
    ADD COLUMN founded_year SMALLINT,
    ADD COLUMN culture_summary TEXT;

ALTER TABLE companies ADD CONSTRAINT companies_founded_year_check
    CHECK (founded_year IS NULL OR founded_year BETWEEN 1700 AND 2200);

CREATE TABLE company_benefits (
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    benefit VARCHAR(100) NOT NULL,
    PRIMARY KEY (company_id, benefit)
);

CREATE TABLE job_screening_questions (
    id UUID PRIMARY KEY,
    job_id UUID NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    prompt VARCHAR(1000) NOT NULL,
    answer_type VARCHAR(20) NOT NULL CHECK (answer_type IN ('TEXT', 'YES_NO', 'SINGLE_CHOICE')),
    required BOOLEAN NOT NULL DEFAULT TRUE,
    display_order INTEGER NOT NULL CHECK (display_order >= 0),
    UNIQUE(job_id, display_order)
);
CREATE INDEX ix_screening_questions_job ON job_screening_questions(job_id, display_order);

CREATE TABLE job_screening_options (
    question_id UUID NOT NULL REFERENCES job_screening_questions(id) ON DELETE CASCADE,
    option_text VARCHAR(240) NOT NULL,
    display_order INTEGER NOT NULL CHECK (display_order >= 0),
    PRIMARY KEY (question_id, option_text),
    UNIQUE(question_id, display_order)
);

CREATE TABLE application_screening_answers (
    id UUID PRIMARY KEY,
    application_id UUID NOT NULL REFERENCES candidate_applications(id) ON DELETE CASCADE,
    question_id UUID REFERENCES job_screening_questions(id) ON DELETE SET NULL,
    question_snapshot VARCHAR(1000) NOT NULL,
    answer_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(application_id, question_id)
);
CREATE INDEX ix_application_screening_answers_application ON application_screening_answers(application_id);
