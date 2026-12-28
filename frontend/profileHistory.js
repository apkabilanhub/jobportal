import { extractResumeSuggestions } from './resumeSuggestions.js'

const tables = { education: 'candidate_education', experience: 'candidate_work_experience', certifications: 'candidate_certifications' }
const ids = { education: 'education_id', experience: 'id', certifications: 'candidate_certification_id' }
const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function validateHistoryRecord(type, body) {
  const text = (value) => String(value || '').trim()
  if (type === 'education') {
    const qualification = text(body.qualification), institution = text(body.institution)
    const year = body.completionYear ? Number(body.completionYear) : null
    if (!qualification || qualification.length > 150 || institution.length > 150
      || (year !== null && (!Number.isInteger(year) || year < 1900 || year > new Date().getFullYear() + 10))) return null
    return { qualification, institution: institution || null, year }
  }
  if (type === 'experience') {
    const jobTitle = text(body.jobTitle), organisation = text(body.organisation)
    const startDate = text(body.startDate), endDate = text(body.endDate), current = body.current === true
    if (!jobTitle || !organisation || jobTitle.length > 150 || organisation.length > 150 || !validDate(startDate)
      || (!current && endDate && (!validDate(endDate) || endDate < startDate))) return null
    return { jobTitle, organisation, startDate, endDate: current ? null : endDate || null, current }
  }
  if (type === 'certifications') {
    const name = text(body.name), completionDate = text(body.completionDate)
    if (!name || name.length > 150 || (completionDate && !validDate(completionDate))) return null
    return { name, completionDate: completionDate || null }
  }
  return null
}

export function registerProfileHistory(app, { pool, authRequired, allowRoles }) {
  const candidate = allowRoles('CANDIDATE')
  app.get('/api/profile/history', authRequired, candidate, async (req, res) => {
    const id = req.user.candidateId
    try {
      const [education] = await pool.query(
        'SELECT education_id AS id, qualification, institution, completion_year AS completionYear FROM candidate_education WHERE candidate_id = ? ORDER BY completion_year DESC, education_id DESC', [id],
      )
      const [experience] = await pool.query(
        `SELECT id, job_title AS jobTitle, organisation_name AS organisation,
         DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate, DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate,
         is_current AS current FROM candidate_work_experience WHERE candidate_id = ? AND deleted_at IS NULL ORDER BY start_date DESC`, [id],
      )
      const [certifications] = await pool.query(
        `SELECT cc.candidate_certification_id AS id, c.certification_name AS name,
         DATE_FORMAT(cc.completion_date, '%Y-%m-%d') AS completionDate FROM candidate_certifications cc
         JOIN certifications c ON c.certification_id = cc.certification_id WHERE cc.candidate_id = ?`, [id],
      )
      const [[resume]] = await pool.query(
        'SELECT parsed_text FROM resume_parsed_data WHERE candidate_id = ? ORDER BY id DESC LIMIT 1', [id],
      )
      res.json({ records: { education, experience: experience.map((row) => ({ ...row, current: Boolean(row.current) })), certifications },
        suggestions: extractResumeSuggestions(resume?.parsed_text) })
    } catch { res.status(500).json({ error: 'Could not load profile history' }) }
  })

  async function save(req, res, type, recordId) {
    const record = validateHistoryRecord(type, req.body)
    if (!record || (recordId !== null && (!Number.isSafeInteger(recordId) || recordId < 1))) {
      return res.status(400).json({ error: 'Review the required fields and dates' })
    }
    const connection = await pool.getConnection()
    try {
      await connection.beginTransaction()
      if (recordId !== null) {
        const [[existing]] = await connection.query(
          `SELECT ${ids[type]} FROM ${tables[type]} WHERE ${ids[type]} = ? AND candidate_id = ?`, [recordId, req.user.candidateId],
        )
        if (!existing) {
          await connection.rollback()
          return res.status(404).json({ error: 'Profile record not found' })
        }
      }
      if (type === 'education') {
        const values = [record.qualification, record.institution, record.year]
        if (recordId === null) await connection.query('INSERT INTO candidate_education (qualification, institution, completion_year, candidate_id) VALUES (?, ?, ?, ?)', [...values, req.user.candidateId])
        else await connection.query('UPDATE candidate_education SET qualification = ?, institution = ?, completion_year = ? WHERE education_id = ? AND candidate_id = ?', [...values, recordId, req.user.candidateId])
      } else if (type === 'experience') {
        const values = [record.jobTitle, record.organisation, record.startDate, record.endDate, record.current]
        if (recordId === null) await connection.query(`INSERT INTO candidate_work_experience
          (job_title, organisation_name, start_date, end_date, is_current, candidate_id) VALUES (?, ?, ?, ?, ?, ?)`, [...values, req.user.candidateId])
        else await connection.query(`UPDATE candidate_work_experience SET job_title = ?, organisation_name = ?, start_date = ?,
          end_date = ?, is_current = ? WHERE id = ? AND candidate_id = ?`, [...values, recordId, req.user.candidateId])
      } else {
        let [[cert]] = await connection.query('SELECT certification_id FROM certifications WHERE certification_name = ? ORDER BY certification_id LIMIT 1', [record.name])
        if (!cert) {
          const [created] = await connection.query('INSERT INTO certifications (certification_name) VALUES (?)', [record.name])
          cert = { certification_id: created.insertId }
        }
        if (recordId === null) await connection.query('INSERT INTO candidate_certifications (certification_id, completion_date, candidate_id) VALUES (?, ?, ?)', [cert.certification_id, record.completionDate, req.user.candidateId])
        else await connection.query('UPDATE candidate_certifications SET certification_id = ?, completion_date = ? WHERE candidate_certification_id = ? AND candidate_id = ?', [cert.certification_id, record.completionDate, recordId, req.user.candidateId])
      }
      await connection.commit()
      res.status(recordId === null ? 201 : 200).json({ message: 'Profile history saved' })
    } catch (err) {
      await connection.rollback()
      res.status(err.code === 'ER_DUP_ENTRY' ? 409 : 500).json({ error: 'Could not save profile history' })
    } finally { connection.release() }
  }
  app.post('/api/profile/history/:type', authRequired, candidate, (req, res) => save(req, res, req.params.type, null))
  app.put('/api/profile/history/:type/:id', authRequired, candidate, (req, res) => save(req, res, req.params.type, Number(req.params.id)))
  app.delete('/api/profile/history/:type/:id', authRequired, candidate, async (req, res) => {
    const { type } = req.params, id = Number(req.params.id)
    if (!Object.hasOwn(tables, type) || !Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid profile record' })
    try {
      const [result] = await pool.query(`DELETE FROM ${tables[type]} WHERE ${ids[type]} = ? AND candidate_id = ?`, [id, req.user.candidateId])
      if (!result.affectedRows) return res.status(404).json({ error: 'Profile record not found' })
      res.json({ message: 'Profile history removed' })
    } catch { res.status(500).json({ error: 'Could not remove profile history' }) }
  })
}
