ALTER TABLE candidate_applications ADD COLUMN resume_document_id UUID
    REFERENCES resume_documents(id) ON DELETE SET NULL;
