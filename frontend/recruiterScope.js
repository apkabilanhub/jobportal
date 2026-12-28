// Recruiters can manage directly assigned jobs, jobs in an explicitly assigned
// organisation, and sample jobs explicitly routed to the demo recruiter.
// The arguments are internal SQL identifiers, never request input.
export function recruiterJobScope(job = 'j', user = '?') {
  return `EXISTS (SELECT 1 FROM recruiters scoped_r
    WHERE scoped_r.user_id = ${user} AND (
      scoped_r.recruiter_id = ${job}.recruiter_id OR
      EXISTS (SELECT 1 FROM organisation_recruiters scoped_or
        WHERE scoped_or.organisation_id = ${job}.organisation_id
          AND scoped_or.recruiter_user_id = scoped_r.user_id) OR
      EXISTS (SELECT 1 FROM demo_recruiter_job_assignments demo
        WHERE demo.job_id = ${job}.job_id AND demo.recruiter_id = scoped_r.recruiter_id)
    ))`
}

export const sampleListingSql = `(j.job_description LIKE 'Sample role for Talentra portal workflow testing at %'
  OR (j.job_title REGEXP ' [0-9]+$' AND j.job_description LIKE
    '% opportunity focused on delivering reliable results, collaborating with cross-functional teams, and improving business outcomes.'))`
