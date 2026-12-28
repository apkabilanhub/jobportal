USE job_portal;

-- Only the explicitly marked sample listings are routed to the demo inbox.
-- Imported and employer-created listings are never included.
CREATE TABLE IF NOT EXISTS demo_recruiter_job_assignments (
    job_id INT PRIMARY KEY,
    recruiter_id INT NOT NULL,
    FOREIGN KEY (job_id) REFERENCES job_postings(job_id) ON DELETE CASCADE,
    FOREIGN KEY (recruiter_id) REFERENCES recruiters(recruiter_id)
);

-- Repair the old alternating organisation assignment on generated sample jobs.
UPDATE job_postings j
LEFT JOIN organisation_company oc ON oc.company_id = j.company_id
SET j.organisation_id = oc.organisation_id,
    j.recruiter_id = (
        SELECT r.recruiter_id FROM recruiters r
        WHERE r.organisation_id = oc.organisation_id
        ORDER BY r.recruiter_id LIMIT 1
    )
WHERE (j.job_description LIKE 'Sample role for Talentra portal workflow testing at %'
    OR (j.job_title REGEXP ' [0-9]+$' AND j.job_description LIKE
      '% opportunity focused on delivering reliable results, collaborating with cross-functional teams, and improving business outcomes.'))
  AND (j.recruiter_id IS NULL OR j.recruiter_id IN (SELECT r.recruiter_id FROM recruiters r
      WHERE r.email IN ('recruiter1@example.com', 'recruiter2@example.com')))
  AND NOT EXISTS (SELECT 1 FROM job_listing_sources s WHERE s.job_id = j.job_id);

INSERT IGNORE INTO demo_recruiter_job_assignments (job_id, recruiter_id)
SELECT j.job_id, r.recruiter_id
FROM job_postings j
JOIN recruiters r ON r.email = 'recruiter1@example.com'
JOIN users u ON u.user_id = r.user_id AND u.role_name = 'RECRUITER'
WHERE (j.job_description LIKE 'Sample role for Talentra portal workflow testing at %'
    OR (j.job_title REGEXP ' [0-9]+$' AND j.job_description LIKE
      '% opportunity focused on delivering reliable results, collaborating with cross-functional teams, and improving business outcomes.'))
  AND j.organisation_id IS NULL AND j.recruiter_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM job_listing_sources s WHERE s.job_id = j.job_id);

-- Fictional applicants for the local demo. Never run this seed on production.
INSERT INTO users (email, full_name, role_name, password_hash)
SELECT d.email, d.full_name, 'CANDIDATE', u.password_hash
FROM (
    SELECT 'demo.applicant1@example.com' AS email, 'Maya Raman' AS full_name
    UNION ALL SELECT 'demo.applicant2@example.com', 'Rohan Iyer'
    UNION ALL SELECT 'demo.applicant3@example.com', 'Anika Rao'
    UNION ALL SELECT 'demo.applicant4@example.com', 'Dev Menon'
    UNION ALL SELECT 'demo.applicant5@example.com', 'Sara Nair'
) d
JOIN users u ON u.email = 'candidate1@example.com' AND u.role_name = 'CANDIDATE'
JOIN recruiters r ON r.email = 'recruiter1@example.com' AND r.user_id IS NOT NULL
WHERE NOT EXISTS (SELECT 1 FROM users existing WHERE existing.email = d.email);

INSERT INTO candidates (user_id, first_name, last_name, city, registration_date)
SELECT u.user_id, SUBSTRING_INDEX(u.full_name, ' ', 1),
       SUBSTRING_INDEX(u.full_name, ' ', -1), 'Chennai', CURRENT_DATE
FROM users u
WHERE u.email IN ('demo.applicant1@example.com', 'demo.applicant2@example.com',
    'demo.applicant3@example.com', 'demo.applicant4@example.com', 'demo.applicant5@example.com')
  AND u.role_name = 'CANDIDATE'
  AND NOT EXISTS (SELECT 1 FROM candidates c WHERE c.user_id = u.user_id);

INSERT INTO candidate_profiles (candidate_id, highest_qualification, total_experience, current_job_title)
SELECT c.candidate_id, 'Bachelor degree', 3, 'Software Engineer'
FROM candidates c JOIN users u ON u.user_id = c.user_id
WHERE u.email IN ('demo.applicant1@example.com', 'demo.applicant2@example.com',
    'demo.applicant3@example.com', 'demo.applicant4@example.com', 'demo.applicant5@example.com')
  AND NOT EXISTS (SELECT 1 FROM candidate_profiles p WHERE p.candidate_id = c.candidate_id);

INSERT INTO applications (candidate_id, job_id, status, cover_letter, submitted_via)
SELECT c.candidate_id, target.job_id, 'APPLIED', 'Fictional application for demo workflow testing.', 'DEMO'
FROM candidates c JOIN users u ON u.user_id = c.user_id
JOIN (
    SELECT MIN(j.job_id) AS job_id FROM job_postings j
    JOIN recruiters r ON r.recruiter_id = j.recruiter_id
    WHERE r.email = 'recruiter1@example.com'
      AND (j.job_description LIKE 'Sample role for Talentra portal workflow testing at %'
        OR (j.job_title REGEXP ' [0-9]+$' AND j.job_description LIKE
          '% opportunity focused on delivering reliable results, collaborating with cross-functional teams, and improving business outcomes.'))
      AND j.availability_status = 'OPEN'
) target ON target.job_id IS NOT NULL
WHERE u.email IN ('demo.applicant1@example.com', 'demo.applicant2@example.com',
    'demo.applicant3@example.com', 'demo.applicant4@example.com', 'demo.applicant5@example.com')
  AND u.role_name = 'CANDIDATE'
  AND NOT EXISTS (SELECT 1 FROM applications a
      WHERE a.candidate_id = c.candidate_id AND a.job_id = target.job_id);
