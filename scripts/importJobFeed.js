import { readFile } from 'node:fs/promises'
import mysql from 'mysql2/promise'
import { validateJobFeed } from './validateJobFeed.js'
import { recordJobAlertMatches } from '../frontend/marketplaceFeatures.js'
import { databaseConfig } from '../frontend/dbConfig.js'

const file = process.argv.slice(2).find((argument) => !argument.startsWith('--'))
if (!file) throw new Error('Usage: node scripts/importJobFeed.js <licensed-feed.json> [--apply]')
const feed = validateJobFeed(JSON.parse(await readFile(file, 'utf8')))
const apply = process.argv.includes('--apply')
const pool = mysql.createPool({
  ...databaseConfig(), connectionLimit: 2,
})
const connection = await pool.getConnection()
const created = []
let failure
try {
  if (apply) await connection.beginTransaction()
  const [companies] = await connection.query('SELECT company_id, company_name FROM companies')
  const byName = new Map(companies.map((company) => [company.company_name.trim().toLowerCase(), company.company_id]))
  for (const listing of feed.listings) {
    if (!byName.has(listing.companyName.toLowerCase())) throw new Error(`Unknown company: ${listing.companyName}`)
  }
  if (!apply) {
    console.log(`Validated ${feed.listings.length} listings from ${feed.source}. No changes made. Use --apply to import.`)
  } else {
    for (const listing of feed.listings) {
      const companyId = byName.get(listing.companyName.toLowerCase())
      const [[existing]] = await connection.query(
        `SELECT s.job_id, j.company_id FROM job_listing_sources s JOIN job_postings j ON j.job_id = s.job_id
         WHERE s.source_name = ? AND s.external_id = ? FOR UPDATE`, [feed.source, listing.externalId],
      )
      if (existing && Number(existing.company_id) !== Number(companyId)) throw new Error(`Company changed for ${listing.externalId}`)
      const values = [listing.title, listing.type, listing.experience, listing.salaryMin, listing.salaryMax, listing.postedOn, listing.description]
      let jobId = existing?.job_id
      if (jobId) {
        await connection.query(
          `UPDATE job_postings SET job_title = ?, job_type = ?, experience_required = ?, salary_min = ?, salary_max = ?,
           job_description = ?, availability_status = 'OPEN' WHERE job_id = ?`, [...values.slice(0, 5), listing.description, jobId],
        )
        await connection.query(
          `UPDATE job_listing_sources SET source_url = ?, apply_url = ?, listing_location = ?, currency_code = ?, expires_on = ? WHERE job_id = ?`,
          [listing.sourceUrl, listing.applyUrl, listing.location, listing.currency || null, listing.expiresOn, jobId],
        )
        await connection.query('DELETE FROM job_skills WHERE job_id = ?', [jobId])
      } else {
        const [result] = await connection.query(
          `INSERT INTO job_postings (job_title, job_type, experience_required, salary_min, salary_max, posted_date,
           job_description, company_id, availability_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'OPEN')`, [...values, companyId],
        )
        jobId = result.insertId
        await connection.query(
          `INSERT INTO job_listing_sources (job_id, source_name, external_id, source_url, apply_url, listing_location, currency_code, expires_on)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, [jobId, feed.source, listing.externalId, listing.sourceUrl, listing.applyUrl, listing.location, listing.currency || null, listing.expiresOn],
        )
        created.push(jobId)
      }
      for (const skill of listing.skills) {
        await connection.query('INSERT IGNORE INTO skills (skill_name) VALUES (?)', [skill])
        await connection.query('INSERT IGNORE INTO job_skills (job_id, skill_id) SELECT ?, skill_id FROM skills WHERE skill_name = ?', [jobId, skill])
      }
    }
    await connection.query(
      `UPDATE job_postings j JOIN job_listing_sources s ON s.job_id = j.job_id
       SET j.availability_status = 'CLOSED' WHERE s.source_name = ? AND s.expires_on < CURRENT_DATE`, [feed.source],
    )
    await connection.commit()
    console.log(`Imported ${feed.listings.length} listings from ${feed.source}; ${created.length} new.`)
  }
} catch (error) {
  if (apply) await connection.rollback()
  failure = error
} finally {
  connection.release()
}
if (failure) {
  await pool.end()
  throw failure
}
if (apply) {
  const notify = async (userId, type, title, message) => {
    await pool.query(
      'INSERT INTO notifications (user_id, notification_type_id, title, message) SELECT ?, notification_type_id, ?, ? FROM notification_types WHERE type_name = ?',
      [userId, title, message, type],
    )
  }
  for (const jobId of created) await recordJobAlertMatches(pool, jobId, notify, { error: console.error })
}
await pool.end()
