import { createHash } from 'node:crypto'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const types = new Set(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE'])
const modes = new Set(['REMOTE', 'HYBRID', 'ONSITE'])
const jobStatuses = new Set(['OPEN', 'CLOSED', 'DRAFT', 'PENDING_REVIEW', 'REJECTED'])
const applicationStatuses = new Set(['SUBMITTED', 'IN_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED', 'WITHDRAWN'])

export function migrationId(kind, sourceId) {
  const bytes = createHash('sha256').update(`talentra-mysql-v1:${kind}:${sourceId}`).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 15) | 80
  bytes[8] = (bytes[8] & 63) | 128
  const hex = bytes.toString('hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

function literal(value) {
  if (value == null || value === '') return 'NULL'
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE'
  return `'${String(value).replace(/\0/g, '').replace(/'/g, "''")}'`
}

function insert(table, columns, values) {
  return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${values.map(literal).join(', ')});`
}

export function planPostgresRehearsal(data, config) {
  const statements = [], blockers = [], warnings = [], counts = { companies: 0, jobs: 0, applications: 0, skills: 0,
    profiles: 0, candidateSkills: 0, education: 0, experience: 0, certifications: 0, projects: 0,
    interviews: 0, messages: 0, shortlists: 0, notes: 0, history: 0, savedJobs: 0, preferences: 0, alerts: 0, alertMatches: 0,
    notifications: 0, notificationPreferences: 0, consents: 0, resumes: 0 }
  const companyIds = new Set(), jobIds = new Set(), accounts = new Map(), duplicateJobs = new Set(), memberships = new Set()
  const applicationIds = new Set(), jobRecruiters = new Map(), profileIds = new Set(), resumeIds = new Set(), resumeLinks = new Map()
  const skillsByJob = new Map()
  for (const skill of data.skills) {
    const key = String(skill.job_id)
    if (!skillsByJob.has(key)) skillsByJob.set(key, [])
    skillsByJob.get(key).push(skill)
  }
  const account = (id, role, context) => {
    const value = String(id || '')
    if (!uuidPattern.test(value)) { blockers.push(`${context}: missing or invalid target account UUID`); return null }
    if (accounts.has(value) && accounts.get(value) !== role) { blockers.push(`${context}: conflicting target account roles`); return null }
    accounts.set(value, role)
    return value
  }
  for (const row of data.companies) {
    const owner = account(config.companyOwnerById?.[row.company_id], 'RECRUITER', `Company ${row.company_id}`)
    if (!owner) continue
    const id = migrationId('company', row.company_id)
    const slug = `legacy-${row.company_id}`
    statements.push(insert('companies', ['id', 'name', 'slug', 'description', 'website', 'industry', 'created_by', 'founded_year'],
      [id, row.company_name, slug, row.company_description || 'Company description unavailable.', row.website, row.industry, owner, row.founded_year]))
    statements.push(insert('company_memberships', ['company_id', 'account_id', 'permission', 'invited_by'], [id, owner, 'OWNER', owner]))
    memberships.add(`${id}:${owner}`)
    companyIds.add(String(row.company_id)); counts.companies++
  }
  for (const row of data.jobs) {
    const expiry = row.expires_on ? Date.parse(row.expires_on + 'T00:00:00Z') : null
    if (row.source_name && (!row.external_id || !/^https:\/\//i.test(row.source_url || '') || !/^https:\/\//i.test(row.apply_url || '')
      || !/^\d{4}-\d{2}-\d{2}$/.test(row.expires_on || '') || !Number.isFinite(expiry)
      || new Date(expiry).toISOString().slice(0, 10) !== row.expires_on)) {
      blockers.push(`Job ${row.job_id}: external listing is missing its source, application link or expiry`); continue
    }
    const owner = config.companyOwnerById?.[row.company_id]
    const recruiter = account(config.recruiterById?.[row.recruiter_id] || (config.useCompanyOwnerForJobs ? owner : null), 'RECRUITER', `Job ${row.job_id}`)
    const location = { ...config.jobDefaults, ...(row.currency_code ? { currency: row.currency_code } : {}), ...config.jobOverrides?.[row.job_id] }
    const type = location.employmentType || config.employmentTypeMap?.[row.job_type]
    const status = location.status || config.jobStatusMap?.[row.availability_status]
    if (!companyIds.has(String(row.company_id)) || !recruiter || !location.country || !/^[A-Z]{3}$/.test(location.currency || '')
      || !types.has(type) || !modes.has(location.workMode) || !jobStatuses.has(status)) {
      blockers.push(`Job ${row.job_id}: missing company, recruiter, location, currency, type, mode or status mapping`); continue
    }
    const companyId = migrationId('company', row.company_id), id = migrationId('job', row.job_id)
    const membership = `${companyId}:${recruiter}`
    if (!memberships.has(membership)) {
      statements.push(insert('company_memberships', ['company_id', 'account_id', 'permission', 'invited_by'], [companyId, recruiter, 'RECRUITER', owner]))
      memberships.add(membership)
    }
    const key = [companyId, row.job_title, location.city || '', location.country].map((part) => String(part).trim().toLowerCase()).join('|')
    let duplicateKey = createHash('md5').update(key).digest('hex')
    if (['OPEN', 'DRAFT', 'PENDING_REVIEW'].includes(status)) {
      if (duplicateJobs.has(key)) { blockers.push(`Job ${row.job_id}: duplicate active role requires an explicit status mapping`); continue }
      duplicateJobs.add(key)
    }
    const expiresAt = row.source_name ? new Date(expiry + 86400000).toISOString() : null
    statements.push(insert('job_postings', ['id', 'company_id', 'recruiter_id', 'title', 'description', 'responsibilities', 'city', 'region', 'country', 'currency', 'salary_min', 'salary_max', 'experience_min_years', 'employment_type', 'work_mode', 'status', 'created_at', 'duplicate_key', 'source_name', 'external_id', 'source_url', 'apply_url', 'source_location', 'expires_at'],
      [id, companyId, recruiter, row.job_title, row.job_description || 'Description unavailable.', row.responsibilities, location.city, location.region, location.country, location.currency, row.salary_min, row.salary_max, row.experience_required, type, location.workMode, status, row.posted_date, duplicateKey,
        row.source_name, row.external_id, row.source_url, row.apply_url, row.listing_location, expiresAt]))
    for (const skill of skillsByJob.get(String(row.job_id)) || []) {
      statements.push(insert('job_skills', ['job_id', 'skill'], [id, skill.skill_name])); counts.skills++
    }
    jobIds.add(String(row.job_id)); jobRecruiters.set(String(row.job_id), recruiter); counts.jobs++
  }
  for (const row of data.applications) {
    const candidate = account(config.candidateById?.[row.candidate_id], 'CANDIDATE', `Application ${row.application_id}`)
    const status = config.applicationStatusMap?.[row.status]
    if (!candidate || !jobIds.has(String(row.job_id)) || !applicationStatuses.has(status)) {
      blockers.push(`Application ${row.application_id}: missing candidate, migrated job or status mapping`); continue
    }
    statements.push(insert('candidate_applications', ['id', 'job_id', 'candidate_id', 'cover_letter', 'status', 'applied_at'],
      [migrationId('application', row.application_id), migrationId('job', row.job_id), candidate, row.cover_letter, status, row.application_date]))
    applicationIds.add(String(row.application_id))
    counts.applications++
  }
  const candidateFor = (candidateId, context) => {
    const id = account(config.candidateById?.[candidateId], 'CANDIDATE', context)
    return id && profileIds.has(String(candidateId)) ? id : null
  }
  const userFor = (userId, context, expectedRole) => {
    const mapping = config.accountByUserId?.[userId]
    if (!mapping || !['CANDIDATE', 'RECRUITER', 'ADMIN'].includes(mapping.role) || (expectedRole && mapping.role !== expectedRole)) {
      blockers.push(`${context}: missing target account mapping for source user ${userId}`); return null
    }
    return account(mapping.id, mapping.role, context)
  }
  for (const row of data.profiles || []) {
    const id = account(config.candidateById?.[row.candidate_id], 'CANDIDATE', `Profile ${row.candidate_id}`)
    if (!id) continue
    const years = row.total_experience == null ? null : Number(row.total_experience)
    if (years !== null && !Number.isInteger(years)) warnings.push(`Profile ${row.candidate_id}: fractional experience omitted`)
    if (Number(row.expected_salary) > 0) warnings.push(`Profile ${row.candidate_id}: salary omitted because the source has no currency`)
    statements.push(insert('candidate_profiles', ['account_id', 'headline', 'city', 'experience_years', 'profile_public'],
      [id, row.current_job_title, row.city, Number.isInteger(years) && years >= 0 ? years : null, config.publishMigratedProfiles === true]))
    profileIds.add(String(row.candidate_id)); counts.profiles++
  }
  for (const row of data.candidateSkills || []) {
    const id = candidateFor(row.candidate_id, `Candidate skill ${row.candidate_id}`)
    if (!id) continue
    statements.push(insert('candidate_profile_skills', ['account_id', 'skill'], [id, row.skill_name])); counts.candidateSkills++
  }
  for (const row of data.education || []) {
    const id = candidateFor(row.candidate_id, `Education ${row.education_id}`)
    if (!id || !row.institution?.trim()) { warnings.push(`Education ${row.education_id}: missing institution or mapped profile, skipped`); continue }
    statements.push(insert('candidate_educations', ['id', 'account_id', 'institution', 'degree', 'description'],
      [migrationId('education', row.education_id), id, row.institution, row.qualification,
        row.completion_year ? `Completion year: ${row.completion_year}` : null])); counts.education++
  }
  for (const row of data.experience || []) {
    const id = candidateFor(row.candidate_id, `Experience ${row.id}`)
    if (!id || !row.start_date || (row.is_current && row.end_date) || (row.end_date && row.end_date < row.start_date)) {
      blockers.push(`Experience ${row.id}: missing profile or inconsistent dates`); continue
    }
    statements.push(insert('candidate_experiences', ['id', 'account_id', 'employer_name', 'job_title', 'start_date', 'end_date', 'is_current_role'],
      [migrationId('experience', row.id), id, row.organisation_name, row.job_title, row.start_date, row.end_date, Boolean(row.is_current)])); counts.experience++
  }
  for (const row of data.certifications || []) {
    const id = candidateFor(row.candidate_id, `Certification ${row.candidate_certification_id}`)
    if (!id || !row.provider?.trim()) { warnings.push(`Certification ${row.candidate_certification_id}: missing issuer or mapped profile, skipped`); continue }
    statements.push(insert('candidate_certifications', ['id', 'account_id', 'name', 'issuer', 'issued_at'],
      [migrationId('certification', row.candidate_certification_id), id, row.certification_name, row.provider, row.completion_date])); counts.certifications++
  }
  for (const row of data.projects || []) {
    const id = candidateFor(row.candidate_id, `Project ${row.id}`)
    if (!id) continue
    const description = [row.project_role && `Role: ${row.project_role}`, row.outcome_text].filter(Boolean).join('\n')
    statements.push(insert('candidate_projects', ['id', 'account_id', 'name', 'description', 'start_date', 'end_date'],
      [migrationId('project', row.id), id, row.project_name, description, row.start_date, row.end_date])); counts.projects++
  }
  const applicationJobs = new Map(data.applications.map(row => [String(row.application_id), String(row.job_id)]))
  for (const row of data.interviews || []) {
    if (!applicationIds.has(String(row.application_id))) { blockers.push(`Interview ${row.id}: application not mapped`); continue }
    const organizer = row.interviewer_user_id != null ? userFor(row.interviewer_user_id, `Interview ${row.id}`, 'RECRUITER')
      : config.useJobRecruiterForInterviews ? jobRecruiters.get(applicationJobs.get(String(row.application_id))) : null
    const status = row.interview_status || 'SCHEDULED', response = row.response_status || 'PENDING'
    if (!organizer || !['SCHEDULED', 'CANCELLED', 'COMPLETED'].includes(status) || !['PENDING', 'ACCEPTED', 'DECLINED'].includes(response)
      || row.duration_minutes < 15 || row.duration_minutes > 240 || (row.meeting_url?.length || 0) > 1000) {
      blockers.push(`Interview ${row.id}: organizer, status, duration or meeting URL requires review`); continue
    }
    statements.push(insert('scheduled_interviews', ['id', 'application_id', 'organizer_id', 'starts_at', 'duration_minutes', 'timezone', 'meeting_url', 'notes', 'status', 'candidate_response', 'created_at'],
      [migrationId('interview', row.id), migrationId('application', row.application_id), organizer, row.scheduled_at, row.duration_minutes, 'UTC', row.meeting_url, row.notes, status, response, row.created_at])); counts.interviews++
  }
  for (const row of data.messages || []) {
    const sender = userFor(row.sender_user_id, `Message ${row.message_id}`)
    if (!sender || !applicationIds.has(String(row.application_id))) { blockers.push(`Message ${row.message_id}: application or sender not mapped`); continue }
    statements.push(insert('application_messages', ['id', 'application_id', 'sender_id', 'message_text', 'created_at'],
      [migrationId('message', row.message_id), migrationId('application', row.application_id), sender, row.message_text, row.created_at])); counts.messages++
  }
  for (const row of data.shortlists || []) {
    const recruiter = userFor(row.user_id, `Shortlist ${row.application_id}`, 'RECRUITER')
    if (!recruiter || !applicationIds.has(String(row.application_id))) { blockers.push(`Shortlist ${row.application_id}: application or recruiter not mapped`); continue }
    statements.push(insert('recruiter_shortlists', ['id', 'recruiter_id', 'application_id', 'created_at'],
      [migrationId('shortlist', `${row.user_id}:${row.application_id}`), recruiter, migrationId('application', row.application_id), row.created_at])); counts.shortlists++
  }
  for (const row of data.notes || []) {
    const recruiter = userFor(row.recruiter_user_id, `Note ${row.id}`, 'RECRUITER')
    if (!recruiter || !applicationIds.has(String(row.application_id))) { blockers.push(`Note ${row.id}: application or recruiter not mapped`); continue }
    statements.push(insert('recruiter_application_notes', ['id', 'application_id', 'recruiter_id', 'note_text', 'created_at'],
      [migrationId('note', row.id), migrationId('application', row.application_id), recruiter, row.note_text, row.created_at])); counts.notes++
  }
  const lastStatus = new Map()
  for (const row of data.applications) {
    if (!applicationIds.has(String(row.application_id))) continue
    statements.push(insert('application_status_history', ['id', 'application_id', 'status', 'changed_at'],
      [migrationId('initial-status', row.application_id), migrationId('application', row.application_id), 'SUBMITTED', row.application_date])); counts.history++
    lastStatus.set(String(row.application_id), 'SUBMITTED')
  }
  for (const row of data.history || []) {
    if (!applicationIds.has(String(row.application_id))) continue
    const status = config.applicationStatusMap?.[row.new_status]
    if (!applicationStatuses.has(status)) { blockers.push(`History ${row.history_id}: unmapped status ${row.new_status}`); continue }
    const previous = lastStatus.get(String(row.application_id))
    if (previous === status) continue
    statements.push(insert('application_status_history', ['id', 'application_id', 'previous_status', 'status', 'changed_at'],
      [migrationId('history', row.history_id), migrationId('application', row.application_id), previous, status, row.changed_at])); counts.history++
    lastStatus.set(String(row.application_id), status)
  }
  for (const row of data.applications) {
    if (applicationIds.has(String(row.application_id)) && lastStatus.get(String(row.application_id)) !== config.applicationStatusMap?.[row.status]) {
      warnings.push(`Application ${row.application_id}: final status has no recorded transition timestamp`)
    }
  }
  for (const row of data.savedJobs || []) {
    const id = candidateFor(row.candidate_id, `Saved job ${row.id}`)
    if (!id || !jobIds.has(String(row.job_id))) { blockers.push(`Saved job ${row.id}: candidate or job not mapped`); continue }
    statements.push(insert('saved_jobs', ['account_id', 'job_id', 'saved_at'], [id, migrationId('job', row.job_id), row.saved_at])); counts.savedJobs++
  }
  const weightNames = ['skills', 'experience', 'education', 'location', 'salary', 'activity']
  for (const row of data.preferences || []) {
    const id = candidateFor(row.candidate_id, `Preferences ${row.candidate_id}`)
    let weights
    try { weights = typeof row.weights === 'string' ? JSON.parse(row.weights) : row.weights } catch { weights = null }
    const values = weightNames.map(name => Number(weights?.[name] ?? 0))
    if (!id || values.some(value => !Number.isInteger(value) || value < 0 || value > 100) || !values.some(Boolean)) {
      blockers.push(`Preferences ${row.candidate_id}: invalid weights or unmapped candidate`); continue
    }
    statements.push(insert('candidate_match_preferences', ['account_id', ...weightNames], [id, ...values])); counts.preferences++
  }
  const alertIds = new Set()
  for (const row of data.alerts || []) {
    if (!row.enabled) { warnings.push(`Alert ${row.job_alert_id}: disabled alert skipped`); continue }
    const id = candidateFor(row.candidate_id, `Alert ${row.job_alert_id}`)
    if (!id || (row.location && !config.alertLocationAsCity) || row.category_name) {
      blockers.push(`Alert ${row.job_alert_id}: candidate, location or category needs explicit review`); continue
    }
    statements.push(insert('saved_searches', ['id', 'account_id', 'name', 'query_text', 'city', 'notify_email'],
      [migrationId('alert', row.job_alert_id), id, `Legacy alert ${row.job_alert_id}`, row.keyword, row.location, false])); counts.alerts++
    alertIds.add(String(row.job_alert_id))
  }
  for (const row of data.alertMatches || []) {
    if (!alertIds.has(String(row.job_alert_id)) || !jobIds.has(String(row.job_id))) continue
    statements.push(insert('saved_search_matches', ['saved_search_id', 'job_id', 'matched_at'],
      [migrationId('alert', row.job_alert_id), migrationId('job', row.job_id), row.matched_at])); counts.alertMatches++
  }
  for (const row of data.notifications || []) {
    const id = userFor(row.user_id, `Notification ${row.notification_id}`)
    if (!id) continue
    statements.push(insert('user_notifications', ['id', 'account_id', 'notification_type', 'title', 'message', 'read_at', 'created_at'],
      [migrationId('notification', row.notification_id), id, String(row.type_name).slice(0, 40), row.title, row.message, row.read_at, row.created_at])); counts.notifications++
  }
  for (const row of data.notificationPreferences || []) {
    const id = userFor(row.user_id, `Notification preferences ${row.user_id}`)
    if (!id) continue
    statements.push(insert('notification_preferences', ['account_id', 'email_enabled', 'job_alerts'],
      [id, Boolean(row.email_notifications), Boolean(row.job_alerts)])); counts.notificationPreferences++
  }
  for (const row of data.consents || []) {
    const id = userFor(row.user_id, `Consent ${row.id}`)
    if (!id) continue
    for (const [accepted, date] of [[true, row.accepted_at], [false, row.withdrawn_at]]) {
      if (!date) continue
      statements.push(insert('consent_records', ['id', 'account_id', 'consent_type', 'version', 'accepted', 'recorded_at'],
        [migrationId('consent', `${row.id}:${accepted}`), id, row.consent_type.slice(0, 40), row.consent_version, accepted, date])); counts.consents++
    }
  }
  for (const row of data.resumes || []) {
    if (!row.sha256) { warnings.push(`Resume ${row.id}: local file not staged`); continue }
    const id = candidateFor(row.candidate_id, `Resume ${row.id}`)
    if (!id) continue
    const resumeId = migrationId('resume', row.id)
    const contentType = row.extension === '.pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    statements.push(insert('resume_documents', ['id', 'account_id', 'display_name', 'stored_key', 'content_type', 'file_size', 'sha256', 'extracted_text', 'created_at'],
      [resumeId, id, String(row.resume_title || `Resume ${row.id}`).slice(0, 180), `${resumeId}${row.extension}`, contentType,
        row.file_size, row.sha256, row.parsed_text, row.created_at])); counts.resumes++; resumeIds.add(String(row.id))
    if (row.resume_url) resumeLinks.set(`${row.candidate_id}:${row.resume_url}`, resumeId)
  }
  for (const row of data.applications) {
    if (!applicationIds.has(String(row.application_id)) || !row.resume_url) continue
    const resumeId = resumeLinks.get(`${row.candidate_id}:${row.resume_url}`)
    if (!resumeId) { warnings.push(`Application ${row.application_id}: attached resume file was not staged`); continue }
    statements.push(`UPDATE candidate_applications SET resume_document_id = ${literal(resumeId)} WHERE id = ${literal(migrationId('application', row.application_id))};`)
  }
  const checks = [...accounts].map(([id, role]) => `IF NOT EXISTS (SELECT 1 FROM accounts WHERE id = '${id}' AND role = '${role}') THEN RAISE EXCEPTION 'Missing or mismatched target account ${id}'; END IF;`)
  const sql = ['-- Rehearsal only. Review omissions before considering a cutover.', 'BEGIN;', 'SET LOCAL standard_conforming_strings = on;', "SET LOCAL TIME ZONE 'UTC';",
    ...(checks.length ? [`DO $talentra_check$ BEGIN ${checks.join('\n')} END $talentra_check$;`] : []), ...statements, 'ROLLBACK;', ''].join('\n')
  return { sql, counts, blockers, warnings, resumeIds }
}
