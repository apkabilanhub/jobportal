import mysql from 'mysql2/promise'
import { distributeCompanyJobs } from './companyJobDistribution.js'
import { companyProfiles } from './companyProfiles.js'
import { routeDemoRecruiterJobs } from './demoRecruiterRouting.js'

const replaceExistingData = process.argv.includes('--replace-all-job-data')
const countArgument = process.argv.slice(2).find((argument) => /^\d+$/.test(argument))
const count = Number(countArgument || companyProfiles.length * 2)
if (!Number.isInteger(count) || count < 1) {
  throw new Error('Job count must be a positive integer')
}
if (!replaceExistingData) {
  throw new Error('This generator deletes existing job and application data. Use scripts/updateCompanyProfiles.js for the safe company catalogue update, or pass --replace-all-job-data only for a disposable database.')
}

const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'job_portal',
  connectionLimit: 4,
})

const normalCompanyWeights = Array(companyProfiles.length).fill(1)

const jobTitles = [
  'Data Analyst',
  'Software Engineer',
  'Cloud Engineer',
  'HR Specialist',
  'Finance Analyst',
  'Product Designer',
  'Operations Specialist',
  'Quality Coordinator',
  'Security Analyst',
  'Marketing Developer',
  'Project Architect',
  'Business Consultant',
]

const jobTypes = ['Full-time', 'Hybrid', 'Remote', 'Contract']

function shuffle(values) {
  const copy = [...values]
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1))
    ;[copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]]
  }
  return copy
}

async function clearExistingJobData() {
  await pool.query('DELETE FROM candidate_job_matches')
  await pool.query('DELETE FROM saved_job')
  await pool.query('DELETE FROM job_skills')
  await pool.query('DELETE FROM consultant_shortlists')
  await pool.query('DELETE FROM consultant_assignments')
  await pool.query('DELETE FROM sourcing_requests')
  await pool.query('DELETE FROM job_applications')
  await pool.query('DELETE FROM job_questionnaire_answer')
  await pool.query('DELETE FROM recruiter_application_note')
  await pool.query('DELETE FROM offers')
  await pool.query('DELETE FROM interview_schedule')
  await pool.query('DELETE FROM interview_feedback')
  await pool.query('DELETE FROM interviews')
  await pool.query('DELETE FROM application_status_history')
  await pool.query('DELETE FROM applications')
  await pool.query('DELETE FROM job_questionnaire')
  await pool.query('DELETE FROM job_postings')
}

async function updateNormalCompanies() {
  const [companies] = await pool.query(
    'SELECT company_id, company_name FROM companies ORDER BY company_id',
  )
  const companyByName = new Map(companies.map((company) => [String(company.company_name).trim().toLowerCase(), company]))
  if (companyByName.size !== companyProfiles.length || companyProfiles.some((profile) => !companyByName.has(profile.companyName.toLowerCase()))) {
    throw new Error(`Expected exactly ${companyProfiles.length} catalogue companies before regenerating demo roles`)
  }

  for (let index = 0; index < companyProfiles.length; index += 1) {
    const { companyName, industry, foundedYear, website, description, city, state } = companyProfiles[index]
    const companyId = companyByName.get(companyName.toLowerCase()).company_id
    await pool.query(
      `UPDATE companies
       SET company_name = ?, industry = ?, founded_year = ?, website = ?, company_description = ?
       WHERE company_id = ?`,
      [companyName, industry, foundedYear, website, description, companyId],
    )
    await pool.query(
      `UPDATE company_locations SET city = ?, state = ?, country = ? WHERE company_id = ?`,
      [city, state, companyProfiles[index].country, companyId],
    )
  }

  const normalEmployers = [
    [companyProfiles[0].companyName, 1],
    [companyProfiles[1].companyName, 2],
    [companyProfiles[2].companyName, 3],
  ]
  for (const [name, employerId] of normalEmployers) {
    await pool.query(
      'UPDATE employers SET company_name = ? WHERE employer_id = ?',
      [name, employerId],
    )
  }

  await pool.query(
    `UPDATE organisations SET organisation_name = CASE organisation_id
       WHEN 1 THEN 'Infosys Limited'
       WHEN 2 THEN 'Tata Consultancy Services Limited'
       ELSE organisation_name
     END`,
  )
  await pool.query(
    `UPDATE users SET full_name = CASE user_id
       WHEN 2 THEN 'Demo Employer 1'
       WHEN 3 THEN 'Demo Recruiter 1'
       WHEN 8 THEN 'Demo Employer 2'
       WHEN 9 THEN 'Demo Recruiter 2'
       WHEN 10 THEN 'Demo Employer 3'
       ELSE full_name
     END`,
  )
  await pool.query(
    `UPDATE recruiters SET recruiter_name = CASE recruiter_id
       WHEN 1 THEN 'Demo Recruiter 1'
       WHEN 2 THEN 'Demo Recruiter 2'
       ELSE recruiter_name
     END`,
  )

  return companyProfiles.map((profile) => companyByName.get(profile.companyName.toLowerCase()).company_id)
}

async function insertNormalJobs(jobCount, companyIds) {
  const [organisations] = await pool.query(
    'SELECT organisation_id FROM organisations ORDER BY organisation_id',
  )
  const [recruiters] = await pool.query(
    'SELECT recruiter_id FROM recruiters ORDER BY recruiter_id',
  )
  const [categories] = await pool.query(
    'SELECT category_id FROM job_categories ORDER BY category_id',
  )
  if (!organisations.length || !recruiters.length || !categories.length) {
    throw new Error('Organisation, recruiter, or category master data is missing')
  }

  const companyAssignment = shuffle(distributeCompanyJobs(companyIds, jobCount, normalCompanyWeights))

  const rows = []
  for (let index = 0; index < jobCount; index += 1) {
    const title = jobTitles[index % jobTitles.length]
    const jobType = jobTypes[index % jobTypes.length]
    const minimum = 500000 + ((index * 25000) % 1000000)
    const companyName = companyProfiles[companyIds.indexOf(companyAssignment[index])].companyName
    const description = `Sample role for Talentra portal workflow testing at ${companyName}. This does not represent a verified live vacancy at the company. ${title} responsibilities include coordinating work and communicating outcomes.`
    const responsibilities = `Plan and deliver ${title.toLowerCase()} work; collaborate with team members; review progress; document decisions and communicate outcomes.`
    const requirements = `Relevant experience for ${title.toLowerCase()}; strong communication; problem-solving skills; ability to work with cross-functional teams.`
    const benefits = 'Flexible work arrangements, learning support, health benefits, and a collaborative team environment.'
    rows.push([
      null,
      companyAssignment[index],
      null,
      categories[index % categories.length].category_id,
      `${title} ${Math.floor(index / jobTitles.length) + 1}`,
      jobType,
      index % 8,
      minimum,
      minimum + 400000,
      `2026-${String((index % 12) + 1).padStart(2, '0')}-${String((index % 28) + 1).padStart(2, '0')}`,
      'OPEN',
      index % 3 === 0,
      description,
      responsibilities,
      requirements,
      benefits,
    ])
  }

  const batchSize = 100
  for (let offset = 0; offset < rows.length; offset += batchSize) {
    await pool.query(
      `INSERT INTO job_postings
       (organisation_id, company_id, recruiter_id, category_id, job_title, job_type,
        experience_required, salary_min, salary_max, posted_date, availability_status,
        consultant_allowed, job_description, responsibilities, requirements, benefits)
       VALUES ?`,
      [rows.slice(offset, offset + batchSize)],
    )
  }
  await routeDemoRecruiterJobs(pool)
}

async function main() {
  await pool.query('SELECT 1')
  await clearExistingJobData()
  const companyIds = await updateNormalCompanies()
  await insertNormalJobs(count, companyIds)

  const [[result]] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM job_postings WHERE availability_status = 'OPEN') AS open_jobs,
       (SELECT COUNT(*) FROM companies) AS companies,
       (SELECT COUNT(*) FROM applications) AS applications`,
  )
  console.log('Normal dataset generation complete:')
  console.log(result)
  await pool.end()
}

main().catch(async (error) => {
  console.error(error)
  await pool.end()
  process.exitCode = 1
})
