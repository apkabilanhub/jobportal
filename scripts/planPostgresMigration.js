import { readFile, writeFile, mkdir, copyFile, rm, stat, chmod } from 'node:fs/promises'
import { constants } from 'node:fs'
import { createHash } from 'node:crypto'
import path from 'node:path'
import mysql from 'mysql2/promise'
import { migrationId, planPostgresRehearsal } from './postgresRehearsal.js'

const [configPath, outputPath, ...flags] = process.argv.slice(2)
if (!configPath || !outputPath || flags.some((flag) => !['--allow-partial', '--stage-resumes'].includes(flag))) {
  throw new Error('Usage: node scripts/planPostgresMigration.js <mapping.json> <new-output.sql> [--allow-partial] [--stage-resumes]')
}
const config = JSON.parse(await readFile(configPath, 'utf8'))
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1', port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root', password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'job_portal', dateStrings: true,
})
try {
  await connection.query("SET time_zone = '+00:00'")
  await connection.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY')
  const select = async (sql) => (await connection.query(sql))[0]
  const data = {
    companies: await select('SELECT company_id, company_name, company_description, website, industry, founded_year FROM companies ORDER BY company_id'),
    jobs: await select(`SELECT j.job_id, j.company_id, j.recruiter_id, j.job_title, j.job_type, j.experience_required,
      j.salary_min, j.salary_max, j.posted_date, j.availability_status, j.job_description, j.responsibilities,
      s.source_name, s.external_id, s.source_url, s.apply_url, s.listing_location, s.currency_code, s.expires_on
      FROM job_postings j LEFT JOIN job_listing_sources s ON s.job_id = j.job_id ORDER BY j.job_id`),
    skills: await select('SELECT js.job_id, s.skill_name FROM job_skills js JOIN skills s ON s.skill_id = js.skill_id ORDER BY js.job_id, s.skill_name'),
    applications: await select('SELECT application_id, candidate_id, job_id, application_date, status, cover_letter, resume_url FROM applications ORDER BY application_id'),
    profiles: await select(`SELECT c.candidate_id, c.city, p.current_job_title, p.total_experience, p.expected_salary
      FROM candidates c LEFT JOIN candidate_profiles p ON p.candidate_id = c.candidate_id ORDER BY c.candidate_id`),
    candidateSkills: await select('SELECT cs.candidate_id, s.skill_name FROM candidate_skills cs JOIN skills s ON s.skill_id = cs.skill_id'),
    education: await select('SELECT education_id, candidate_id, qualification, institution, completion_year FROM candidate_education'),
    experience: await select(`SELECT id, candidate_id, organisation_name, job_title, start_date, end_date, is_current
      FROM candidate_work_experience WHERE deleted_at IS NULL`),
    certifications: await select(`SELECT cc.candidate_certification_id, cc.candidate_id, cc.completion_date, c.certification_name, c.provider
      FROM candidate_certifications cc JOIN certifications c ON c.certification_id = cc.certification_id`),
    projects: await select('SELECT id, candidate_id, project_name, project_role, outcome_text, start_date, end_date FROM candidate_project WHERE deleted_at IS NULL'),
    interviews: await select(`SELECT i.id, i.application_id, i.interviewer_user_id, i.scheduled_at, i.duration_minutes,
      i.meeting_url, i.interview_status, i.notes, i.created_at, r.response_status FROM interview_schedule i
      LEFT JOIN interview_responses r ON r.interview_id = i.id WHERE i.deleted_at IS NULL`),
    messages: await select('SELECT message_id, application_id, sender_user_id, message_text, created_at FROM application_messages'),
    shortlists: await select('SELECT user_id, application_id, created_at FROM recruiter_shortlist'),
    notes: await select(`SELECT id, application_id, recruiter_user_id, note_text, created_at FROM recruiter_application_note WHERE deleted_at IS NULL`),
    history: await select('SELECT history_id, application_id, old_status, new_status, changed_at FROM application_status_history ORDER BY changed_at, history_id'),
    savedJobs: await select('SELECT id, candidate_id, job_id, saved_at FROM saved_job'),
    preferences: await select('SELECT candidate_id, weights FROM candidate_match_preferences'),
    alerts: await select(`SELECT a.job_alert_id, c.candidate_id, a.keyword, a.location, a.category_name, a.enabled
      FROM job_alerts a LEFT JOIN candidates c ON c.user_id = a.user_id`),
    alertMatches: await select('SELECT job_alert_id, job_id, matched_at FROM job_alert_matches'),
    notifications: await select(`SELECT n.notification_id, n.user_id, t.type_name, n.title, n.message, n.read_at, n.created_at
      FROM notifications n JOIN notification_types t ON t.notification_type_id = n.notification_type_id`),
    notificationPreferences: await select('SELECT user_id, email_notifications, job_alerts FROM user_preferences'),
    consents: await select(`SELECT id, user_id, consent_type, consent_version, accepted_at, withdrawn_at FROM consent_record WHERE deleted_at IS NULL`),
    resumes: await select(`SELECT r.id, r.candidate_id, r.resume_title, r.resume_url, r.created_at, COALESCE(p.parsed_text, r.resume_body) AS parsed_text FROM candidate_resume r
      LEFT JOIN resume_parsed_data p ON p.resume_id = r.id WHERE r.deleted_at IS NULL`),
  }
  const omitted = {}
  const tables = await select('SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE()')
  const omittedTables = ['users', 'candidate_resume', 'resume_parsed_data', 'job_listing_sources',
    'gig_requests', 'gig_applications', 'gig_assignments', 'wallets', 'wallet_ledger',
    'wallet_transactions', 'payment_transactions', 'candidate_language', 'candidate_assessment', 'course_enrollment',
    'community_post', 'support_ticket', 'session_devices', 'payment_idempotency']
  const existing = new Set(tables.map((table) => table.name))
  for (const table of omittedTables) {
    if (existing.has(table)) omitted[table] = Number((await select(`SELECT COUNT(*) AS total FROM ${table}`))[0].total)
  }
  await connection.rollback()
  const staged = []
  if (flags.includes('--stage-resumes')) {
    for (const resume of data.resumes) {
      const supplied = config.resumeFilesById?.[resume.id]
      if (!supplied) continue
      const file = path.resolve(path.dirname(path.resolve(configPath)), supplied)
      const extension = path.extname(file).toLowerCase()
      const info = await stat(file)
      if (!['.pdf', '.docx'].includes(extension) || !info.isFile() || info.size < 1 || info.size > 10485760) {
        throw new Error(`Resume ${resume.id}: provide a PDF or DOCX file of up to 10 MB`)
      }
      const hash = createHash('sha256').update(await readFile(file)).digest('hex')
      Object.assign(resume, { extension, file_size: info.size, sha256: hash })
      staged.push({ id: resume.id, file, extension, hash })
    }
  }
  const plan = planPostgresRehearsal(data, config)
  const report = { counts: plan.counts, blockers: plan.blockers, warnings: plan.warnings, separatelyHandledTables: omitted }
  console.log(JSON.stringify(report, null, 2))
  if (plan.blockers.length && !flags.includes('--allow-partial')) {
    process.exitCode = 1
  } else {
    const directory = `${outputPath}.files`
    let createdDirectory = false
    try {
      const included = staged.filter(file => plan.resumeIds.has(String(file.id)))
      if (included.length) {
        await mkdir(directory, { mode: 0o700 }); createdDirectory = true
        for (const file of included) {
          const destination = path.join(directory, `${migrationId('resume', file.id)}${file.extension}`)
          await copyFile(file.file, destination, constants.COPYFILE_EXCL)
          await chmod(destination, 0o600)
          if (createHash('sha256').update(await readFile(destination)).digest('hex') !== file.hash) throw new Error(`Resume ${file.id} changed during staging`)
        }
      }
      await writeFile(outputPath, plan.sql, { flag: 'wx', mode: 0o600 })
    } catch (error) {
      if (createdDirectory) await rm(directory, { recursive: true, force: true })
      throw error
    }
    console.log(`Rehearsal SQL written to ${outputPath}. It ends with ROLLBACK.`)
  }
} finally {
  await connection.end()
}
