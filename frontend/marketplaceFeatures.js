import { recruiterJobScope } from './recruiterScope.js'

export const defaultMatchWeights = { skills: 40, experience: 25, education: 15, location: 10, salary: 10, activity: 0 }

export function scoreMatches(matches, weights = defaultMatchWeights, history = []) {
  const tokens = (title) => new Set(String(title || '').toLowerCase().split(/\W+/).filter(Boolean))
  const past = history.map(tokens).filter((terms) => terms.size)
  const total = Object.values(weights).reduce((sum, weight) => sum + Number(weight), 0) || 1
  return matches.map((match) => {
    const terms = tokens(match.job_title)
    const activity = past.length && terms.size ? Math.max(...past.map((prior) =>
      [...terms].filter((term) => prior.has(term)).length / terms.size * 100)) : 50
    const scores = {
      skills: Number(match.skill_match_score || 0), experience: Number(match.experience_score || 0),
      education: Number(match.education_score || 0), location: Number(match.location_score || 0),
      salary: Number(match.salary_score || 0), activity,
    }
    const final = Object.keys(scores).reduce((sum, key) => sum + scores[key] * Number(weights[key] || 0), 0) / total
    return { ...match, activity_score: Math.round(activity), final_score: Math.round(final * 100) / 100 }
  }).sort((a, b) => b.final_score - a.final_score || a.job_id - b.job_id)
    .map((match, index) => ({ ...match, candidate_rank: index + 1 }))
}

export async function getMatchWeights(pool, candidateId) {
  const [[row]] = await pool.query('SELECT weights FROM candidate_match_preferences WHERE candidate_id = ?', [candidateId])
  const saved = typeof row?.weights === 'string' ? JSON.parse(row.weights) : row?.weights
  return { ...defaultMatchWeights, ...saved }
}

export async function postingCompanies(pool, user) {
  const scope = user.roleName === 'ADMIN' ? '1 = 1'
    : user.roleName === 'EMPLOYER' ? 'o.employer_id = ?'
      : user.roleName === 'RECRUITER' ? 'EXISTS (SELECT 1 FROM organisation_recruiters r WHERE r.organisation_id = o.organisation_id AND r.recruiter_user_id = ?)'
        : '1 = 0'
  const params = user.roleName === 'EMPLOYER' ? [user.employerId || 0]
    : user.roleName === 'RECRUITER' ? [user.userId] : []
  const [rows] = await pool.query(
    `SELECT oc.organisation_id, c.company_id, c.company_name FROM organisation_company oc
     JOIN organisations o ON o.organisation_id = oc.organisation_id
     JOIN companies c ON c.company_id = oc.company_id WHERE ${scope} ORDER BY c.company_name`, params,
  )
  return rows
}

// Marketplace workflows for the current Express/MySQL portal.
export function registerMarketplaceFeatures(app, { pool, authRequired, allowRoles, canManageApplication, emitNotification, logger }) {
  registerProfileHistory(app, { pool, authRequired, allowRoles })
  async function notify(userId, type, title, message) {
    try {
      await pool.query(
        `INSERT INTO notifications (user_id, notification_type_id, title, message)
         SELECT ?, notification_type_id, ?, ? FROM notification_types WHERE type_name = ?`,
        [userId, title, message, type],
      )
      emitNotification(`user:${userId}`, { notification_id: `update-${Date.now()}-${userId}`, title, message })
    } catch (err) { logger.error({ err }, 'Could not record marketplace notification') }
  }
  async function applicationRecipient(user, id) {
    if (!Number.isSafeInteger(id) || id < 1) return null
    const [[application]] = await pool.query(
      `SELECT a.application_id, c.user_id AS candidate_user_id, j.recruiter_id,
              o.employer_id, COALESCE(r.user_id, dr.user_id) AS recruiter_user_id, e.user_id AS employer_user_id
       FROM applications a JOIN candidates c ON c.candidate_id = a.candidate_id
       JOIN job_postings j ON j.job_id = a.job_id
       LEFT JOIN recruiters r ON r.recruiter_id = j.recruiter_id
       LEFT JOIN demo_recruiter_job_assignments d ON d.job_id = j.job_id
       LEFT JOIN recruiters dr ON dr.recruiter_id = d.recruiter_id
       LEFT JOIN organisations o ON o.organisation_id = j.organisation_id
       LEFT JOIN employers e ON e.employer_id = o.employer_id
       WHERE a.application_id = ?`, [id],
    )
    if (!application) return null
    if (user.roleName === 'CANDIDATE' && application.candidate_user_id === user.userId) {
      return application.recruiter_user_id || application.employer_user_id || null
    }
    if (['RECRUITER', 'EMPLOYER'].includes(user.roleName) && await canManageApplication(user, id)) {
      return application.candidate_user_id
    }
    return null
  }

  app.get('/api/posting-companies', authRequired, allowRoles('RECRUITER', 'EMPLOYER', 'ADMIN'), async (req, res) => {
    try { res.json(await postingCompanies(pool, req.user)) }
    catch { res.status(500).json({ error: 'Could not load assigned companies' }) }
  })
  app.get('/api/match-preferences', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    try { res.json(await getMatchWeights(pool, req.user.candidateId)) }
    catch { res.status(500).json({ error: 'Could not load recommendation preferences' }) }
  })
  app.put('/api/match-preferences', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    const weights = Object.fromEntries(Object.keys(defaultMatchWeights).map((key) => [key, Number(req.body[key])]))
    if (Object.values(weights).some((value) => !Number.isFinite(value) || value < 0 || value > 100)
      || !Object.values(weights).some(Boolean)) return res.status(400).json({ error: 'Use weights from 0 to 100 with at least one above zero' })
    try {
      await pool.query(
        `INSERT INTO candidate_match_preferences (candidate_id, weights) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE weights = VALUES(weights)`, [req.user.candidateId, JSON.stringify(weights)],
      )
      res.json({ message: 'Recommendation preferences saved' })
    } catch { res.status(500).json({ error: 'Could not save recommendation preferences' }) }
  })
  app.post('/api/admin/company-assignments', authRequired, allowRoles('ADMIN'), async (req, res) => {
    const userId = Number(req.body.userId)
    const companyId = Number(req.body.companyId)
    if (![userId, companyId].every((id) => Number.isSafeInteger(id) && id > 0)) {
      return res.status(400).json({ error: 'Choose a user and company' })
    }
    const connection = await pool.getConnection()
    try {
      await connection.beginTransaction()
      const [[user]] = await connection.query('SELECT role_name FROM users WHERE user_id = ?', [userId])
      const [[company]] = await connection.query('SELECT company_name FROM companies WHERE company_id = ? FOR UPDATE', [companyId])
      if (!company || !['EMPLOYER', 'RECRUITER'].includes(user?.role_name)) {
        await connection.rollback()
        return res.status(400).json({ error: 'Choose an employer or recruiter and an existing company' })
      }
      const [[assignment]] = await connection.query(
        `SELECT o.organisation_id, o.employer_id FROM organisation_company oc
         JOIN organisations o ON o.organisation_id = oc.organisation_id WHERE oc.company_id = ?`, [companyId],
      )
      if (user.role_name === 'EMPLOYER') {
        const [[employer]] = await connection.query('SELECT employer_id FROM employers WHERE user_id = ?', [userId])
        if (!employer || (assignment && assignment.employer_id !== employer.employer_id)) {
          await connection.rollback()
          return res.status(409).json({ error: 'Company is already assigned or employer profile is unavailable' })
        }
        if (!assignment) {
          const [org] = await connection.query('INSERT INTO organisations (employer_id, organisation_name) VALUES (?, ?)', [employer.employer_id, company.company_name])
          await connection.query('INSERT INTO organisation_company (organisation_id, company_id) VALUES (?, ?)', [org.insertId, companyId])
        }
      } else {
        if (!assignment) {
          await connection.rollback()
          return res.status(409).json({ error: 'Assign an employer to this company first' })
        }
        const [result] = await connection.query('UPDATE recruiters SET organisation_id = ?, company_id = ? WHERE user_id = ?', [assignment.organisation_id, companyId, userId])
        if (!result.affectedRows) {
          await connection.rollback()
          return res.status(404).json({ error: 'Recruiter profile unavailable' })
        }
        await connection.query('INSERT IGNORE INTO organisation_recruiters (organisation_id, recruiter_user_id) VALUES (?, ?)', [assignment.organisation_id, userId])
      }
      await connection.commit()
      res.json({ message: 'Company assignment saved' })
    } catch {
      await connection.rollback()
      res.status(500).json({ error: 'Could not save company assignment' })
    } finally { connection.release() }
  })

  app.get('/api/conversations', authRequired, allowRoles('CANDIDATE', 'RECRUITER', 'EMPLOYER'), async (req, res) => {
    const scope = req.user.roleName === 'CANDIDATE' ? 'c.user_id = ?'
      : req.user.roleName === 'RECRUITER' ? recruiterJobScope() : 'e.user_id = ?'
    try {
      const [rows] = await pool.query(
        `SELECT a.application_id, j.job_title, co.company_name, c.first_name, c.last_name,
                MAX(m.created_at) AS last_message_at
         FROM applications a JOIN candidates c ON c.candidate_id = a.candidate_id
         JOIN job_postings j ON j.job_id = a.job_id JOIN companies co ON co.company_id = j.company_id
         LEFT JOIN recruiters r ON r.recruiter_id = j.recruiter_id
         LEFT JOIN organisations o ON o.organisation_id = j.organisation_id
         LEFT JOIN employers e ON e.employer_id = o.employer_id
         LEFT JOIN application_messages m ON m.application_id = a.application_id
         WHERE ${scope} GROUP BY a.application_id, j.job_title, co.company_name, c.first_name, c.last_name
         ORDER BY last_message_at DESC, a.application_id DESC`, [req.user.userId],
      )
      res.json(rows)
    } catch { res.status(500).json({ error: 'Could not load conversations' }) }
  })
  app.get('/api/conversations/:id', authRequired, allowRoles('CANDIDATE', 'RECRUITER', 'EMPLOYER'), async (req, res) => {
    const id = Number(req.params.id)
    try {
      if (!await applicationRecipient(req.user, id)) return res.status(404).json({ error: 'Conversation unavailable' })
      const [messages] = await pool.query(
        `SELECT m.message_id, m.message_text, m.created_at, m.sender_user_id, u.full_name AS sender_name
         FROM application_messages m JOIN users u ON u.user_id = m.sender_user_id
         WHERE m.application_id = ? ORDER BY m.message_id LIMIT 500`, [id],
      )
      res.json(messages)
    } catch { res.status(500).json({ error: 'Could not load messages' }) }
  })
  app.post('/api/conversations/:id', authRequired, allowRoles('CANDIDATE', 'RECRUITER', 'EMPLOYER'), async (req, res) => {
    const id = Number(req.params.id)
    const message = String(req.body.message || '').trim()
    if (!message || message.length > 3000) return res.status(400).json({ error: 'Enter a message of up to 3,000 characters' })
    try {
      const recipient = await applicationRecipient(req.user, id)
      if (!recipient) return res.status(404).json({ error: 'Conversation unavailable' })
      await pool.query('INSERT INTO application_messages (application_id, sender_user_id, message_text) VALUES (?, ?, ?)', [id, req.user.userId, message])
      await notify(recipient, 'APPLICATION_STATUS', 'New application message', 'You have a new message in your inbox.')
      res.status(201).json({ message: 'Message sent' })
    } catch { res.status(500).json({ error: 'Could not send message' }) }
  })

  app.get('/api/recruiter/shortlist', authRequired, allowRoles('RECRUITER', 'EMPLOYER'), async (req, res) => {
    try {
      const [rows] = await pool.query('SELECT application_id FROM recruiter_shortlist WHERE user_id = ?', [req.user.userId])
      res.json(rows.map((row) => row.application_id))
    } catch { res.status(500).json({ error: 'Could not load shortlist' }) }
  })
  app.put('/api/recruiter/shortlist/:id', authRequired, allowRoles('RECRUITER', 'EMPLOYER'), async (req, res) => {
    const id = Number(req.params.id)
    if (!Number.isSafeInteger(id) || id < 1 || typeof req.body.saved !== 'boolean') return res.status(400).json({ error: 'Invalid shortlist selection' })
    try {
      if (!await canManageApplication(req.user, id)) return res.status(404).json({ error: 'Application not found' })
      if (req.body.saved) await pool.query('INSERT IGNORE INTO recruiter_shortlist (user_id, application_id) VALUES (?, ?)', [req.user.userId, id])
      else await pool.query('DELETE FROM recruiter_shortlist WHERE user_id = ? AND application_id = ?', [req.user.userId, id])
      res.json({ message: req.body.saved ? 'Added to your shortlist' : 'Removed from your shortlist' })
    } catch { res.status(500).json({ error: 'Could not update shortlist' }) }
  })

  app.get('/api/employer/dashboard', authRequired, allowRoles('EMPLOYER'), async (req, res) => {
    try {
      const [jobs] = await pool.query(
        `SELECT j.job_id, j.job_title, j.availability_status, c.company_name, COUNT(a.application_id) AS applications
         FROM organisations o JOIN job_postings j ON j.organisation_id = o.organisation_id
         JOIN companies c ON c.company_id = j.company_id LEFT JOIN applications a ON a.job_id = j.job_id
         WHERE o.employer_id = ? GROUP BY j.job_id, j.job_title, j.availability_status, c.company_name
         ORDER BY applications DESC, j.job_id DESC`, [req.user.employerId || 0],
      )
      const [statuses] = await pool.query(
        `SELECT a.status, COUNT(*) AS count FROM organisations o
         JOIN job_postings j ON j.organisation_id = o.organisation_id
         JOIN applications a ON a.job_id = j.job_id WHERE o.employer_id = ? GROUP BY a.status`,
        [req.user.employerId || 0],
      )
      res.json({ jobs, statuses })
    } catch { res.status(500).json({ error: 'Could not load employer dashboard' }) }
  })

  app.get('/api/my-interviews', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    try {
      const [rows] = await pool.query(
        `SELECT i.id, i.scheduled_at, i.duration_minutes, i.meeting_url, i.interview_status,
                j.job_title, c.company_name, r.response_status
         FROM interview_schedule i JOIN applications a ON a.application_id = i.application_id
         JOIN candidates candidate ON candidate.candidate_id = a.candidate_id
         JOIN job_postings j ON j.job_id = a.job_id JOIN companies c ON c.company_id = j.company_id
         LEFT JOIN interview_responses r ON r.interview_id = i.id
         WHERE candidate.user_id = ? AND i.deleted_at IS NULL ORDER BY i.scheduled_at DESC`, [req.user.userId],
      )
      res.json(rows)
    } catch { res.status(500).json({ error: 'Could not load interviews' }) }
  })
  app.put('/api/my-interviews/:id/response', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    const id = Number(req.params.id)
    const response = String(req.body.response || '').toUpperCase()
    if (!Number.isSafeInteger(id) || id < 1 || !['ACCEPTED', 'DECLINED'].includes(response)) {
      return res.status(400).json({ error: 'Choose accept or decline' })
    }
    try {
      const [[interview]] = await pool.query(
        `SELECT i.id, i.interviewer_user_id FROM interview_schedule i
         JOIN applications a ON a.application_id = i.application_id
         JOIN candidates c ON c.candidate_id = a.candidate_id
         WHERE i.id = ? AND c.user_id = ? AND i.deleted_at IS NULL AND i.interview_status = 'SCHEDULED'`, [id, req.user.userId],
      )
      if (!interview) return res.status(404).json({ error: 'Interview unavailable' })
      await pool.query(
        `INSERT INTO interview_responses (interview_id, response_status) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE response_status = VALUES(response_status)`, [id, response],
      )
      if (interview.interviewer_user_id) await notify(interview.interviewer_user_id, 'APPLICATION_STATUS', 'Interview response', `Candidate has ${response.toLowerCase()} the interview.`)
      res.json({ message: 'Interview response saved' })
    } catch { res.status(500).json({ error: 'Could not save interview response' }) }
  })

  app.get('/api/recruitment/analytics', authRequired, allowRoles('RECRUITER', 'EMPLOYER'), async (req, res) => {
    const scope = req.user.roleName === 'RECRUITER' ? recruiterJobScope() : 'o.employer_id = ?'
    const scopeId = req.user.roleName === 'RECRUITER' ? req.user.userId : req.user.employerId || 0
    try {
      const [[metrics]] = await pool.query(
        `SELECT COUNT(*) AS applications,
           SUM(a.status IN ('OFFERED', 'SELECTED')) AS offers,
           SUM(a.status = 'INTERVIEW') AS at_interview,
           AVG(TIMESTAMPDIFF(HOUR, a.application_date, h.first_interview_at)) AS hours_to_interview
         FROM applications a JOIN job_postings j ON j.job_id = a.job_id
         LEFT JOIN recruiters r ON r.recruiter_id = j.recruiter_id
         LEFT JOIN organisations o ON o.organisation_id = j.organisation_id
         LEFT JOIN (SELECT application_id, MIN(changed_at) AS first_interview_at
           FROM application_status_history WHERE new_status = 'INTERVIEW' GROUP BY application_id) h
           ON h.application_id = a.application_id WHERE ${scope}`, [scopeId],
      )
      res.json(metrics)
    } catch { res.status(500).json({ error: 'Could not load hiring analytics' }) }
  })

  app.get('/api/job-alerts', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    try {
      const [alerts] = await pool.query('SELECT job_alert_id, keyword, location, enabled FROM job_alerts WHERE user_id = ? ORDER BY job_alert_id DESC', [req.user.userId])
      const [matches] = await pool.query(
        `SELECT m.job_alert_id, j.job_id, j.job_title, c.company_name, m.matched_at
         FROM job_alert_matches m JOIN job_alerts a ON a.job_alert_id = m.job_alert_id
         JOIN job_postings j ON j.job_id = m.job_id JOIN companies c ON c.company_id = j.company_id
         LEFT JOIN job_listing_sources src ON src.job_id = j.job_id
         WHERE a.user_id = ? AND a.enabled = TRUE AND j.availability_status = 'OPEN'
           AND (src.job_id IS NULL OR src.expires_on >= CURRENT_DATE) AND ${visibleJobSql}
         ORDER BY m.matched_at DESC, j.job_id DESC LIMIT 100`, [req.user.userId],
      )
      res.json({ alerts, matches })
    } catch { res.status(500).json({ error: 'Could not load job alerts' }) }
  })
  app.post('/api/job-alerts', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    const keyword = String(req.body.keyword || '').trim().slice(0, 100)
    const location = String(req.body.location || '').trim().slice(0, 100)
    if (!keyword && !location) return res.status(400).json({ error: 'Enter a role, skill or location' })
    const connection = await pool.getConnection()
    try {
      await connection.beginTransaction()
      const [result] = await connection.query('INSERT INTO job_alerts (user_id, keyword, location) VALUES (?, ?, ?)', [req.user.userId, keyword, location])
      await connection.query(
        `INSERT IGNORE INTO job_alert_matches (job_alert_id, job_id)
         SELECT ?, j.job_id FROM job_postings j JOIN companies c ON c.company_id = j.company_id
         LEFT JOIN job_listing_sources src ON src.job_id = j.job_id
         WHERE j.availability_status = 'OPEN'
           AND (src.job_id IS NULL OR src.expires_on >= CURRENT_DATE) AND ${visibleJobSql}
           AND (? = '' OR LOWER(j.job_title) LIKE CONCAT('%', LOWER(?), '%') OR LOWER(c.company_name) LIKE CONCAT('%', LOWER(?), '%')
             OR EXISTS (SELECT 1 FROM job_skills js JOIN skills s ON s.skill_id = js.skill_id
               WHERE js.job_id = j.job_id AND LOWER(s.skill_name) LIKE CONCAT('%', LOWER(?), '%')))
           AND (? = '' OR (src.job_id IS NOT NULL AND LOWER(src.listing_location) LIKE CONCAT('%', LOWER(?), '%'))
             OR (src.job_id IS NULL AND EXISTS (SELECT 1 FROM company_locations l WHERE l.company_id = c.company_id
             AND LOWER(CONCAT_WS(' ', l.city, l.state, l.country)) LIKE CONCAT('%', LOWER(?), '%'))))
         ORDER BY j.job_id DESC LIMIT 100`, [result.insertId, keyword, keyword, keyword, keyword, location, location, location],
      )
      await connection.commit()
      res.status(201).json({ message: 'Job alert saved' })
    } catch {
      await connection.rollback()
      res.status(500).json({ error: 'Could not save job alert' })
    } finally { connection.release() }
  })
  app.delete('/api/job-alerts/:id', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    const id = Number(req.params.id)
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid alert' })
    try {
      await pool.query('DELETE FROM job_alerts WHERE job_alert_id = ? AND user_id = ?', [id, req.user.userId])
      res.json({ message: 'Job alert removed' })
    } catch { res.status(500).json({ error: 'Could not remove job alert' }) }
  })

  app.get('/api/profile/skills', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    try {
      const [skills] = await pool.query(
        `SELECT s.skill_name FROM candidate_skills cs JOIN skills s ON s.skill_id = cs.skill_id
         WHERE cs.candidate_id = ? ORDER BY s.skill_name`, [req.user.candidateId],
      )
      const [[parsed]] = await pool.query(
        `SELECT extracted_skills FROM resume_parsed_data WHERE candidate_id = ?
         ORDER BY id DESC LIMIT 1`, [req.user.candidateId],
      )
      const extracted = typeof parsed?.extracted_skills === 'string'
        ? JSON.parse(parsed.extracted_skills) : parsed?.extracted_skills
      res.json({ skills: skills.map((row) => row.skill_name), suggested: Array.isArray(extracted) ? extracted : [] })
    } catch { res.status(500).json({ error: 'Could not load profile skills' }) }
  })
  app.put('/api/profile/skills', authRequired, allowRoles('CANDIDATE'), async (req, res) => {
    const skills = Array.isArray(req.body.skills)
      ? [...new Set(req.body.skills.map((skill) => String(skill).trim()).filter(Boolean))] : null
    if (!skills || skills.length > 50 || skills.some((skill) => skill.length > 100)) {
      return res.status(400).json({ error: 'Provide up to 50 skills of 100 characters each' })
    }
    const connection = await pool.getConnection()
    try {
      await connection.beginTransaction()
      await connection.query('DELETE FROM candidate_skills WHERE candidate_id = ?', [req.user.candidateId])
      for (const skill of skills) {
        await connection.query('INSERT IGNORE INTO skills (skill_name) VALUES (?)', [skill])
        await connection.query(
          `INSERT IGNORE INTO candidate_skills (candidate_id, skill_id)
           SELECT ?, skill_id FROM skills WHERE skill_name = ?`, [req.user.candidateId, skill],
        )
      }
      await connection.commit()
      res.json({ message: 'Profile skills saved' })
    } catch {
      await connection.rollback()
      res.status(500).json({ error: 'Could not save profile skills' })
    } finally { connection.release() }
  })

  return (jobId) => recordJobAlertMatches(pool, jobId, notify, logger)
}

export async function recordJobAlertMatches(pool, jobId, notify, logger) {
    try {
      await pool.query(
        `INSERT IGNORE INTO job_alert_matches (job_alert_id, job_id)
         SELECT a.job_alert_id, j.job_id FROM job_alerts a
         JOIN job_postings j ON j.job_id = ? JOIN companies c ON c.company_id = j.company_id
         LEFT JOIN job_listing_sources src ON src.job_id = j.job_id
         WHERE a.enabled = TRUE AND j.availability_status = 'OPEN'
           AND (src.job_id IS NULL OR src.expires_on >= CURRENT_DATE) AND ${visibleJobSql}
           AND (COALESCE(a.keyword, '') = '' OR LOWER(j.job_title) LIKE CONCAT('%', LOWER(a.keyword), '%')
             OR LOWER(c.company_name) LIKE CONCAT('%', LOWER(a.keyword), '%')
             OR EXISTS (SELECT 1 FROM job_skills js JOIN skills s ON s.skill_id = js.skill_id
               WHERE js.job_id = j.job_id AND LOWER(s.skill_name) LIKE CONCAT('%', LOWER(a.keyword), '%')))
           AND (COALESCE(a.location, '') = '' OR (src.job_id IS NOT NULL
             AND LOWER(src.listing_location) LIKE CONCAT('%', LOWER(a.location), '%')) OR (src.job_id IS NULL AND EXISTS (
             SELECT 1 FROM company_locations l WHERE l.company_id = c.company_id
             AND LOWER(CONCAT_WS(' ', l.city, l.state, l.country)) LIKE CONCAT('%', LOWER(a.location), '%'))))`, [jobId],
      )
      const [recipients] = await pool.query(
        `SELECT DISTINCT a.user_id FROM job_alert_matches m
         JOIN job_alerts a ON a.job_alert_id = m.job_alert_id
         LEFT JOIN user_preferences p ON p.user_id = a.user_id
         WHERE m.job_id = ? AND a.enabled = TRUE AND COALESCE(p.job_alerts, TRUE) = TRUE`, [jobId],
      )
      const [[job]] = await pool.query('SELECT job_title FROM job_postings WHERE job_id = ?', [jobId])
      for (const recipient of recipients) {
        await notify(recipient.user_id, 'JOB_ALERT', 'New matching job', `${job?.job_title || 'A job'} matches your saved alert.`)
      }
    } catch (err) { logger.error({ err }, 'Could not record job alert matches') }
}
import { registerProfileHistory } from './profileHistory.js'

import { visibleJobSql } from './trust.js'
