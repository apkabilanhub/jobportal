import { writeFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'
import { companyProfiles } from './companyProfiles.js'
import { routeDemoRecruiterJobs } from './demoRecruiterRouting.js'

const applyChanges = process.argv.includes('--apply')
const databaseName = process.env.DB_NAME || 'job_portal'
const backupFile = `/private/tmp/${databaseName}-company-catalog-${Date.now()}.json`
const profileByName = new Map(companyProfiles.map((profile) => [profile.companyName.trim().toLowerCase(), profile]))
const pool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: databaseName,
  connectionLimit: 2,
})

function hasLinkedData(job) {
  return [
    job.has_application,
    job.has_legacy_application,
    job.has_saved_reference,
    job.has_sourcing_reference,
    job.has_questionnaire,
  ].some((value) => Number(value) > 0)
}

async function readPlan(connection, lockRows = false) {
  const [companies] = await connection.query(
    `SELECT company_id, company_name, industry, founded_year, website, company_description
     FROM companies ORDER BY company_id${lockRows ? ' FOR UPDATE' : ''}`,
  )
  if (companies.length > companyProfiles.length) {
    throw new Error(`Found ${companies.length} company rows; the safe catalogue update expects at most ${companyProfiles.length}. No updates applied.`)
  }

  const existingByName = new Map()
  for (const company of companies) {
    const key = String(company.company_name).trim().toLowerCase()
    if (!profileByName.has(key)) throw new Error(`Company "${company.company_name}" is outside the approved real-company catalogue. No updates applied.`)
    if (existingByName.has(key)) throw new Error(`Duplicate company name "${company.company_name}" found. No updates applied.`)
    existingByName.set(key, company)
  }

  const [jobs] = await connection.query(
    `SELECT j.job_id, j.company_id,
       EXISTS(SELECT 1 FROM applications a WHERE a.job_id = j.job_id) AS has_application,
       EXISTS(SELECT 1 FROM job_applications ja WHERE ja.job_id = j.job_id) AS has_legacy_application,
       EXISTS(SELECT 1 FROM saved_job s WHERE s.job_id = j.job_id) AS has_saved_reference,
       EXISTS(SELECT 1 FROM sourcing_requests sr WHERE sr.job_id = j.job_id) AS has_sourcing_reference,
       EXISTS(SELECT 1 FROM job_questionnaire jq WHERE jq.job_id = j.job_id) AS has_questionnaire
     FROM job_postings j WHERE j.availability_status = 'OPEN'
     ORDER BY j.job_id${lockRows ? ' FOR UPDATE' : ''}`,
  )
  const companyById = new Map(companies.map((company) => [Number(company.company_id), String(company.company_name).trim().toLowerCase()]))
  const protectedJobs = jobs.filter(hasLinkedData)
  const protectedCounts = new Map(companyProfiles.map((profile) => [profile.companyName.trim().toLowerCase(), 0]))
  for (const job of protectedJobs) {
    const name = companyById.get(Number(job.company_id))
    if (!name || !protectedCounts.has(name)) throw new Error(`Linked job ${job.job_id} refers to an unknown company. No updates applied.`)
    protectedCounts.set(name, protectedCounts.get(name) + 1)
  }
  const overfull = [...protectedCounts].filter(([, count]) => count > 2)
  if (overfull.length) {
    throw new Error(`Cannot keep exactly two open roles per company without moving linked jobs (${overfull.map(([name, count]) => `${profileByName.get(name).companyName}: ${count}`).join(', ')}). No updates applied.`)
  }

  const slots = []
  for (const profile of companyProfiles) {
    const key = profile.companyName.trim().toLowerCase()
    for (let count = protectedCounts.get(key); count < 2; count += 1) slots.push(key)
  }
  const movableJobs = jobs.filter((job) => !hasLinkedData(job))
  const keptMovableJobs = movableJobs.slice(0, slots.length)
  const closingJobs = movableJobs.slice(slots.length)

  return {
    companies,
    existingByName,
    jobs,
    protectedJobs,
    keptMovableJobs,
    closingJobs,
    newRoleAssignments: slots.slice(keptMovableJobs.length),
    assignments: keptMovableJobs.map((job, index) => ({ jobId: Number(job.job_id), previousCompanyId: Number(job.company_id), nextCompanyName: slots[index] })),
  }
}

async function updateCatalog(connection, plan) {
  const [locations] = await connection.query(
    'SELECT location_id, company_id, city, state, country FROM company_locations ORDER BY company_id, location_id',
  )
  await writeFile(backupFile, JSON.stringify({
    database: databaseName,
    createdAt: new Date().toISOString(),
    companies: plan.companies,
    locations,
    openJobSnapshot: plan.jobs.map(({ job_id, company_id }) => ({ jobId: job_id, companyId: company_id, availabilityStatus: 'OPEN' })),
  }, null, 2), { mode: 0o600 })

  const companyIds = new Map()
  for (const profile of companyProfiles) {
    const key = profile.companyName.trim().toLowerCase()
    const existing = plan.existingByName.get(key)
    let companyId
    if (existing) {
      companyId = Number(existing.company_id)
      const [result] = await connection.execute(
        `UPDATE companies SET company_name = ?, industry = ?, founded_year = ?, website = ?, company_description = ?
         WHERE company_id = ?`,
        [profile.companyName, profile.industry, profile.foundedYear, profile.website, profile.description, companyId],
      )
      if (result.affectedRows > 1) throw new Error(`Company ${profile.companyName} matched multiple rows; rolling back.`)
    } else {
      const [result] = await connection.execute(
        `INSERT INTO companies(company_name, industry, founded_year, website, company_description)
         VALUES (?, ?, ?, ?, ?)`,
        [profile.companyName, profile.industry, profile.foundedYear, profile.website, profile.description],
      )
      companyId = Number(result.insertId)
    }
    companyIds.set(key, companyId)

    const [existingLocations] = await connection.execute(
      'SELECT location_id FROM company_locations WHERE company_id = ? ORDER BY location_id LIMIT 1',
      [companyId],
    )
    if (existingLocations.length) {
      await connection.execute(
        'UPDATE company_locations SET city = ?, state = ?, country = ? WHERE location_id = ?',
        [profile.city, profile.state, profile.country, existingLocations[0].location_id],
      )
    } else {
      await connection.execute(
        'INSERT INTO company_locations(company_id, city, state, country) VALUES (?, ?, ?, ?)',
        [companyId, profile.city, profile.state, profile.country],
      )
    }
  }

  for (const assignment of plan.assignments) {
    const [result] = await connection.execute(
      `UPDATE job_postings SET company_id = ?
       WHERE job_id = ? AND company_id = ? AND availability_status = 'OPEN'`,
      [companyIds.get(assignment.nextCompanyName), assignment.jobId, assignment.previousCompanyId],
    )
    if (assignment.previousCompanyId !== companyIds.get(assignment.nextCompanyName) && result.affectedRows !== 1) {
      throw new Error(`Open job ${assignment.jobId} changed while the catalogue was updating; rolling back.`)
    }
  }
  for (const job of plan.closingJobs) {
    const [result] = await connection.execute(
      `UPDATE job_postings SET availability_status = 'CLOSED'
       WHERE job_id = ? AND availability_status = 'OPEN'`,
      [job.job_id],
    )
    if (result.affectedRows !== 1) throw new Error(`Surplus sample job ${job.job_id} changed while the catalogue was updating; rolling back.`)
  }

  const roleSeeds = {
    'Artificial Intelligence': ['AI Product Engineer', 'Data Operations Analyst'],
    Healthcare: ['Healthcare Data Analyst', 'Clinical Operations Specialist'],
    Banking: ['Financial Analyst', 'Technology Risk Engineer'],
    Insurance: ['Risk Analyst', 'Software Engineer'],
    Airlines: ['Operations Analyst', 'Software Engineer'],
    Logistics: ['Supply Chain Analyst', 'Operations Specialist'],
    Retail: ['Product Analyst', 'Operations Specialist'],
    'Food and Beverage': ['Product Analyst', 'Operations Specialist'],
    'Food and Delivery': ['Data Analyst', 'Operations Specialist'],
    Telecommunications: ['Network Engineer', 'Business Analyst'],
    'Aerospace and Defense': ['Systems Engineer', 'Program Analyst'],
    Aerospace: ['Systems Engineer', 'Data Analyst'],
    Automotive: ['Manufacturing Engineer', 'Software Engineer'],
    'Video Games': ['Software Engineer', 'Product Designer'],
    'Media and Entertainment': ['Software Engineer', 'Content Operations Analyst'],
  }
  const [organisations] = await connection.query('SELECT organisation_id FROM organisations ORDER BY organisation_id')
  const [recruiters] = await connection.query('SELECT recruiter_id FROM recruiters ORDER BY recruiter_id')
  const [categories] = await connection.query('SELECT category_id FROM job_categories ORDER BY category_id')
  if (plan.newRoleAssignments.length && (!organisations.length || !recruiters.length || !categories.length)) {
    throw new Error('Organisation, recruiter, or job category master data is missing; no new sample roles were created.')
  }
  const companyByName = new Map([...companyIds].map(([name, id]) => [name, id]))
  const newJobs = plan.newRoleAssignments.map((companyName, index) => {
    const profile = profileByName.get(companyName)
    const seedTitles = roleSeeds[profile.industry] || ['Software Engineer', 'Business Operations Analyst']
    const title = seedTitles[index % 2]
    const salaryMin = 650000 + ((index % 16) * 50000)
    return [
      null,
      companyByName.get(companyName),
      null,
      categories[index % categories.length].category_id,
      title,
      index % 3 === 0 ? 'Remote' : index % 3 === 1 ? 'Hybrid' : 'Full-time',
      index % 7,
      salaryMin,
      salaryMin + 450000,
      new Date().toISOString().slice(0, 10),
      'OPEN',
      index % 4 === 0,
      `Sample role for Talentra portal workflow testing at ${profile.companyName}. This does not represent a verified live vacancy at the company.`,
      `Plan and deliver ${title.toLowerCase()} work; collaborate with team members; document decisions and communicate outcomes.`,
      `Relevant experience for ${title.toLowerCase()}; strong communication; problem-solving skills; and cross-functional collaboration.`,
      'Sample listing benefits: flexible work arrangements, learning support, and a collaborative team environment.',
    ]
  })
  for (let offset = 0; offset < newJobs.length; offset += 100) {
    await connection.query(
      `INSERT INTO job_postings
       (organisation_id, company_id, recruiter_id, category_id, job_title, job_type,
        experience_required, salary_min, salary_max, posted_date, availability_status,
        consultant_allowed, job_description, responsibilities, requirements, benefits)
       VALUES ?`,
      [newJobs.slice(offset, offset + 100)],
    )
  }
  if (newJobs.length) await routeDemoRecruiterJobs(connection)

  const [[matchCount]] = await connection.query('SELECT COUNT(*) AS count FROM candidate_job_matches')
  if (Number(matchCount.count) > 0) {
    const [[routineCount]] = await connection.query(
      `SELECT COUNT(*) AS count FROM information_schema.ROUTINES
       WHERE ROUTINE_SCHEMA = ? AND ROUTINE_NAME = 'refresh_candidate_job_matches' AND ROUTINE_TYPE = 'PROCEDURE'`,
      [databaseName],
    )
    if (Number(routineCount.count) === 0) throw new Error('Candidate matches exist but the refresh procedure is unavailable; rolling back.')
    await connection.query('CALL refresh_candidate_job_matches()')
  }

  const [verified] = await connection.query(
    `SELECT c.company_name, COUNT(j.job_id) AS open_roles
     FROM companies c LEFT JOIN job_postings j
       ON j.company_id = c.company_id AND j.availability_status = 'OPEN'
     GROUP BY c.company_id, c.company_name ORDER BY c.company_id`,
  )
  if (verified.length !== 500 || verified.some((company) => Number(company.open_roles) !== 2)) {
    throw new Error('Final catalogue verification failed; rolling back.')
  }
  return verified
}

async function main() {
  const connection = await pool.getConnection()
  let transactionOpen = false
  try {
    if (applyChanges) {
      await connection.beginTransaction()
      transactionOpen = true
    }
    const plan = await readPlan(connection, applyChanges)
    console.log(`${applyChanges ? 'Applying' : 'Dry run'}: ${plan.existingByName.size} profile updates, ${500 - plan.existingByName.size} company inserts, and ${plan.jobs.length} current open sample jobs.`)
    console.log(`Preserving ${plan.protectedJobs.length} linked jobs, reallocating ${plan.assignments.length} unlinked jobs, and closing ${plan.closingJobs.length} unlinked surplus jobs.`)
    console.log(`Creating ${plan.newRoleAssignments.length} sample roles. Target: 500 real companies, 1000 open sample roles, and exactly 2 open roles per company.`)
    if (!applyChanges) return

    const verified = await updateCatalog(connection, plan)
    await connection.commit()
    transactionOpen = false
    console.log(`Updated ${verified.length} company profiles and verified all 1000 open sample roles. Backup: ${backupFile}`)
  } catch (error) {
    if (transactionOpen) await connection.rollback()
    throw error
  } finally {
    connection.release()
    await pool.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
