const hostExpression = (column) => `LOWER(SUBSTRING_INDEX(SUBSTRING_INDEX(${column}, '/', 3), '/', -1))`

export const visibleJobSql = 'NOT EXISTS (SELECT 1 FROM job_trust_visibility tv WHERE tv.job_id = j.job_id AND tv.hidden = TRUE)'
export const verifiedJobSql = `EXISTS (
  SELECT 1 FROM approved_job_sources ts JOIN company_trust ct ON ct.company_id = ts.company_id
  WHERE ts.company_id = j.company_id AND ts.source_name = src.source_name
    AND ts.enabled = TRUE AND ct.verified = TRUE
    AND ts.source_host = ${hostExpression('src.source_url')}
    AND ts.apply_host = ${hostExpression('src.apply_url')}
    AND LOWER(src.source_url) LIKE 'https://%' AND LOWER(src.apply_url) LIKE 'https://%'
)`

const idOf = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null
const noteOf = (value) => typeof value === 'string' && value.trim().length >= 8 && value.trim().length <= 500 ? value.trim() : null
const hostOf = (value) => {
  const host = String(value || '').trim().toLowerCase()
  return /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(host) ? host : null
}
const reasons = new Set(['IMPERSONATION', 'SUSPICIOUS_PAYMENT', 'MISLEADING', 'EXPIRED', 'OTHER'])

export function registerTrustRoutes(app, { pool, authRequired, allowRoles }) {
  const admin = [authRequired, allowRoles('ADMIN')]
  const route = (handler) => async (req, res) => {
    try { await handler(req, res) } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'This item was already submitted' })
      if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(404).json({ error: 'Referenced item not found' })
      return res.status(500).json({ error: 'Trust request could not be completed' })
    }
  }
  async function transaction(actor, action, subject, note, work) {
    const connection = await pool.getConnection()
    try {
      await connection.beginTransaction()
      const result = await work(connection)
      await connection.query('INSERT INTO trust_audit_events (actor_id, action, subject, note) VALUES (?, ?, ?, ?)', [actor, action, subject, note])
      await connection.commit()
      return result
    } catch (error) {
      await connection.rollback()
      throw error
    } finally { connection.release() }
  }

  app.post('/api/jobs/:jobId/report', authRequired, route(async (req, res) => {
    const id = idOf(req.params.jobId)
    const details = String(req.body.details || '').trim()
    if (!id || !reasons.has(req.body.reason) || details.length < 8 || details.length > 1000) {
      return res.status(400).json({ error: 'Choose a reason and provide 8–1000 characters of detail' })
    }
    const [[job]] = await pool.query(`SELECT j.job_id FROM job_postings j WHERE j.job_id = ? AND j.availability_status = 'OPEN' AND ${visibleJobSql}`, [id])
    if (!job) return res.status(404).json({ error: 'Job not found' })
    await pool.query('INSERT INTO job_trust_reports (job_id, reporter_id, reason, details) VALUES (?, ?, ?, ?)', [id, req.user.userId, req.body.reason, details])
    res.status(201).json({ message: 'Report submitted for review' })
  }))

  app.get('/api/admin/trust', ...admin, route(async (_req, res) => {
    const [[companies], [sources], [reports]] = await Promise.all([
      pool.query('SELECT ct.*, c.company_name FROM company_trust ct JOIN companies c ON c.company_id = ct.company_id WHERE ct.verified = TRUE ORDER BY c.company_name'),
      pool.query('SELECT s.*, c.company_name FROM approved_job_sources s JOIN companies c ON c.company_id = s.company_id ORDER BY c.company_name, s.source_name'),
      pool.query(`SELECT r.*, j.job_title, c.company_name, COALESCE(v.hidden, FALSE) AS hidden
        FROM job_trust_reports r JOIN job_postings j ON j.job_id = r.job_id
        JOIN companies c ON c.company_id = j.company_id LEFT JOIN job_trust_visibility v ON v.job_id = j.job_id
        ORDER BY r.created_at DESC, r.report_id DESC LIMIT 200`),
    ])
    res.json({ companies, sources, reports })
  }))

  app.put('/api/admin/trust/companies/:id', ...admin, route(async (req, res) => {
    const id = idOf(req.params.id), note = noteOf(req.body.evidence)
    if (!id || !note || typeof req.body.verified !== 'boolean') return res.status(400).json({ error: 'Provide a company, verification decision and evidence' })
    await transaction(req.user.userId, 'COMPANY_VERIFICATION', String(id), note, (db) => db.query(
      `INSERT INTO company_trust (company_id, verified, reviewed_by, evidence) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE verified = VALUES(verified), reviewed_by = VALUES(reviewed_by), evidence = VALUES(evidence)`,
      [id, req.body.verified, req.user.userId, note],
    ))
    res.json({ message: 'Company verification updated' })
  }))

  app.put('/api/admin/trust/sources', ...admin, route(async (req, res) => {
    const id = idOf(req.body.companyId), name = String(req.body.sourceName || '').trim()
    const sourceHost = hostOf(req.body.sourceHost), applyHost = hostOf(req.body.applyHost), note = noteOf(req.body.evidence)
    if (!id || !/^[a-zA-Z0-9:_-]{1,80}$/.test(name) || !sourceHost || !applyHost || !note || typeof req.body.enabled !== 'boolean') {
      return res.status(400).json({ error: 'Provide a company, source name, exact HTTPS hostnames and evidence' })
    }
    await transaction(req.user.userId, 'SOURCE_APPROVAL', `${id}:${name}`, note, (db) => db.query(
      `INSERT INTO approved_job_sources (company_id, source_name, source_host, apply_host, enabled, reviewed_by, evidence)
       VALUES (?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE source_host = VALUES(source_host),
       apply_host = VALUES(apply_host), enabled = VALUES(enabled), reviewed_by = VALUES(reviewed_by), evidence = VALUES(evidence)`,
      [id, name, sourceHost, applyHost, req.body.enabled, req.user.userId, note],
    ))
    res.json({ message: 'Source approval updated' })
  }))

  app.patch('/api/admin/trust/reports/:id', ...admin, route(async (req, res) => {
    const id = idOf(req.params.id), note = noteOf(req.body.note), decision = req.body.decision
    if (!id || !note || !['DISMISSED', 'HIDDEN'].includes(decision)) return res.status(400).json({ error: 'Provide a review decision and note' })
    const result = await transaction(req.user.userId, 'REPORT_REVIEW', String(id), note, async (db) => {
      const [[report]] = await db.query('SELECT job_id FROM job_trust_reports WHERE report_id = ? AND status = \'PENDING\' FOR UPDATE', [id])
      if (!report) return false
      if (decision === 'HIDDEN') await db.query(
        `INSERT INTO job_trust_visibility (job_id, hidden, reviewed_by, note) VALUES (?, TRUE, ?, ?)
         ON DUPLICATE KEY UPDATE hidden = TRUE, reviewed_by = VALUES(reviewed_by), note = VALUES(note)`,
        [report.job_id, req.user.userId, note],
      )
      await db.query('UPDATE job_trust_reports SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = CURRENT_TIMESTAMP WHERE report_id = ?',
        [decision, req.user.userId, note, id])
      return true
    })
    if (!result) return res.status(409).json({ error: 'Report is missing or already reviewed' })
    res.json({ message: 'Report reviewed' })
  }))

  app.put('/api/admin/trust/jobs/:id/visibility', ...admin, route(async (req, res) => {
    const id = idOf(req.params.id), note = noteOf(req.body.note)
    if (!id || !note || typeof req.body.hidden !== 'boolean') return res.status(400).json({ error: 'Provide visibility and a review note' })
    await transaction(req.user.userId, 'JOB_VISIBILITY', String(id), note, (db) => db.query(
      `INSERT INTO job_trust_visibility (job_id, hidden, reviewed_by, note) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE hidden = VALUES(hidden), reviewed_by = VALUES(reviewed_by), note = VALUES(note)`,
      [id, req.body.hidden, req.user.userId, note],
    ))
    res.json({ message: 'Job visibility updated' })
  }))
}
