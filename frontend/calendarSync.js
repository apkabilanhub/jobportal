function calendarProviders(env) {
  return {
    ...(env.GOOGLE_CALENDAR_ACCESS_TOKEN && env.GOOGLE_CALENDAR_ID ? {
      google: { token: env.GOOGLE_CALENDAR_ACCESS_TOKEN, calendarId: env.GOOGLE_CALENDAR_ID },
    } : {}),
    ...(env.MICROSOFT_CALENDAR_ACCESS_TOKEN ? { microsoft: { token: env.MICROSOFT_CALENDAR_ACCESS_TOKEN } } : {}),
  }
}

export async function syncCalendarEvent(provider, config, interview, fetcher = fetch) {
  const start = new Date(Number(interview.start_epoch) * 1000)
  const end = new Date(start.getTime() + Number(interview.duration_minutes) * 60000)
  const title = `Interview · ${interview.job_title} · ${interview.company_name}`
  const google = provider === 'google'
  const base = google
    ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(config.calendarId)}/events`
    : 'https://graph.microsoft.com/v1.0/me/events'
  const deterministicId = `talentra${interview.id}`
  const eventId = interview.external_event_id || (google ? deterministicId : null)
  const headers = { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' }
  const call = (url, method, body) => fetcher(url, {
    method, headers, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(20000),
  })
  if (interview.interview_status === 'CANCELLED') {
    if (!eventId) return null
    const response = await call(`${base}/${encodeURIComponent(eventId)}`, 'DELETE')
    if (!response.ok && response.status !== 404 && response.status !== 410) throw new Error(`Calendar returned ${response.status}`)
    return null
  }
  const description = interview.meeting_url ? `Meeting: ${interview.meeting_url}` : 'Interview scheduled in Talentra'
  const body = google ? {
    summary: title, description, start: { dateTime: start.toISOString() }, end: { dateTime: end.toISOString() },
  } : {
    subject: title, body: { contentType: 'text', content: description },
    start: { dateTime: start.toISOString().replace(/Z$/, ''), timeZone: 'UTC' },
    end: { dateTime: end.toISOString().replace(/Z$/, ''), timeZone: 'UTC' },
    ...(!interview.external_event_id ? { transactionId: `talentra-interview-${interview.id}` } : {}),
  }
  let response
  if (interview.external_event_id) response = await call(`${base}/${encodeURIComponent(interview.external_event_id)}`, 'PATCH', body)
  else {
    response = await call(base, 'POST', google ? { ...body, id: deterministicId } : body)
    if (google && response.status === 409) response = await call(`${base}/${deterministicId}`, 'PATCH', body)
  }
  if (!response.ok) throw new Error(`Calendar returned ${response.status}`)
  if (response.status === 204 && eventId) return eventId
  const result = await response.json()
  if (!result.id && !eventId) throw new Error('Calendar returned no event ID')
  return result.id || eventId
}

export function createCalendarSync(pool, logger, env = process.env) {
  const providers = calendarProviders(env)
  let running = false
  async function enqueue(interviewId) {
    for (const provider of Object.keys(providers)) {
      await pool.query(
        `INSERT INTO calendar_sync_events (interview_id, provider) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE state = 'PENDING', next_attempt_at = CURRENT_TIMESTAMP`, [interviewId, provider],
      )
    }
    return Object.keys(providers).length
  }
  async function run() {
    if (running || !Object.keys(providers).length) return
    running = true
    let connection
    let locked = false
    try {
      connection = await pool.getConnection()
      const [[lock]] = await connection.query("SELECT GET_LOCK('talentra-calendar-sync', 0) AS acquired")
      if (!lock.acquired) return
      locked = true
      const [rows] = await connection.query(
        `SELECT s.interview_id AS id, s.provider, s.external_event_id, s.attempts,
                i.interview_status, UNIX_TIMESTAMP(i.scheduled_at) AS start_epoch, i.duration_minutes,
                i.meeting_url, j.job_title, c.company_name
         FROM calendar_sync_events s JOIN interview_schedule i ON i.id = s.interview_id
         JOIN applications a ON a.application_id = i.application_id
         JOIN job_postings j ON j.job_id = a.job_id JOIN companies c ON c.company_id = j.company_id
         WHERE s.state IN ('PENDING', 'ERROR', 'DELETE_PENDING') AND s.next_attempt_at <= CURRENT_TIMESTAMP
         ORDER BY s.next_attempt_at LIMIT 50`,
      )
      for (const row of rows) {
        if (!providers[row.provider]) continue
        try {
          const id = await syncCalendarEvent(row.provider, providers[row.provider], row)
          await connection.query(
            `UPDATE calendar_sync_events SET external_event_id = ?, state = ?, last_error = NULL, attempts = 0
             WHERE interview_id = ? AND provider = ?`,
            [id, row.interview_status === 'CANCELLED' ? 'DELETED' : 'SYNCED', row.id, row.provider],
          )
        } catch (error) {
          const delay = Math.min(3600, 30 * 2 ** Math.min(Number(row.attempts), 7))
          await connection.query(
            `UPDATE calendar_sync_events SET state = 'ERROR', attempts = attempts + 1, last_error = ?,
             next_attempt_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? SECOND) WHERE interview_id = ? AND provider = ?`,
            [String(error.message || 'Calendar sync failed').slice(0, 120), delay, row.id, row.provider],
          )
        }
      }
    } catch (err) { logger.error({ err }, 'Calendar sync worker failed') }
    finally {
      if (locked) await connection.query("SELECT RELEASE_LOCK('talentra-calendar-sync')").catch(() => null)
      connection?.release()
      running = false
    }
  }
  return { enqueue, run, start() {
    if (!Object.keys(providers).length) return
    void run()
    setInterval(() => void run(), 60000).unref()
  } }
}

export function registerCalendarRoutes(app, { pool, authRequired, allowRoles, canManageApplication, calendarSync }) {
  const hiring = allowRoles('RECRUITER', 'EMPLOYER', 'ADMIN')
  app.get('/api/recruiter/applications/:id/interviews', authRequired, hiring, async (req, res) => {
    const id = Number(req.params.id)
    try {
      if (!await canManageApplication(req.user, id)) return res.status(404).json({ error: 'Application not found' })
      const [rows] = await pool.query(
        `SELECT i.id, UNIX_TIMESTAMP(i.scheduled_at) AS start_epoch, i.duration_minutes, i.meeting_url, i.interview_status
         FROM interview_schedule i WHERE i.application_id = ? AND i.deleted_at IS NULL ORDER BY i.scheduled_at DESC`, [id],
      )
      if (rows.length) {
        const [states] = await pool.query(
          'SELECT interview_id, provider, state FROM calendar_sync_events WHERE interview_id IN (?)', [rows.map((row) => row.id)],
        )
        for (const row of rows) row.calendar_sync = states.filter((state) => state.interview_id === row.id)
      }
      res.json(rows)
    } catch { res.status(500).json({ error: 'Could not load interviews' }) }
  })
  app.patch('/api/recruiter/interviews/:id', authRequired, hiring, async (req, res) => {
    const id = Number(req.params.id)
    const cancel = req.body.cancel === true
    const start = new Date(String(req.body.startsAt || '')).getTime()
    if (!Number.isSafeInteger(id) || id < 1 || (!cancel && !Number.isFinite(start))) {
      return res.status(400).json({ error: 'Provide an interview and new time or cancel it' })
    }
    try {
      const [[interview]] = await pool.query('SELECT application_id FROM interview_schedule WHERE id = ? AND deleted_at IS NULL', [id])
      if (!interview || !await canManageApplication(req.user, interview.application_id)) return res.status(404).json({ error: 'Interview not found' })
      if (cancel) await pool.query("UPDATE interview_schedule SET interview_status = 'CANCELLED' WHERE id = ?", [id])
      else {
        await pool.query("UPDATE interview_schedule SET scheduled_at = FROM_UNIXTIME(?), interview_status = 'SCHEDULED' WHERE id = ?", [Math.floor(start / 1000), id])
        await pool.query('DELETE FROM interview_responses WHERE interview_id = ?', [id])
      }
      await calendarSync.enqueue(id)
      res.json({ message: cancel ? 'Interview cancelled' : 'Interview rescheduled' })
    } catch { res.status(500).json({ error: 'Could not update interview' }) }
  })
  app.post('/api/recruiter/interviews/:id/calendar-sync', authRequired, hiring, async (req, res) => {
    const id = Number(req.params.id)
    try {
      const [[interview]] = await pool.query('SELECT application_id FROM interview_schedule WHERE id = ? AND deleted_at IS NULL', [id])
      if (!interview || !await canManageApplication(req.user, interview.application_id)) return res.status(404).json({ error: 'Interview not found' })
      const count = await calendarSync.enqueue(id)
      res.json({ message: count ? 'Calendar sync queued for configured providers' : 'No calendar provider is configured' })
    } catch { res.status(500).json({ error: 'Could not queue calendar sync' }) }
  })
}
