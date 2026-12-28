// Route generated sample listings without assigning real companies to unrelated recruiters.
// Call inside the caller's transaction after creating sample jobs.
export async function routeDemoRecruiterJobs(db) {
  await db.query(
    `UPDATE job_postings j JOIN organisation_company oc ON oc.company_id = j.company_id
     SET j.organisation_id = oc.organisation_id,
         j.recruiter_id = (SELECT r.recruiter_id FROM recruiters r
           WHERE r.organisation_id = oc.organisation_id ORDER BY r.recruiter_id LIMIT 1)
     WHERE j.organisation_id IS NULL AND j.recruiter_id IS NULL
       AND j.job_description LIKE 'Sample role for Talentra portal workflow testing at %'
       AND NOT EXISTS (SELECT 1 FROM job_listing_sources s WHERE s.job_id = j.job_id)`,
  )
  await db.query(
    `INSERT IGNORE INTO demo_recruiter_job_assignments (job_id, recruiter_id)
     SELECT j.job_id, r.recruiter_id FROM job_postings j
     JOIN recruiters r ON r.email = 'recruiter1@example.com'
     JOIN users u ON u.user_id = r.user_id AND u.role_name = 'RECRUITER'
     WHERE j.organisation_id IS NULL AND j.recruiter_id IS NULL
       AND j.job_description LIKE 'Sample role for Talentra portal workflow testing at %'
       AND NOT EXISTS (SELECT 1 FROM job_listing_sources s WHERE s.job_id = j.job_id)`,
  )
}
