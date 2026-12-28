import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, pool } from '../server.js'

// Changes application statuses. Run only on a disposable seeded database.
describe.skipIf(process.env.RUN_DASHBOARD_INTEGRATION !== '1')('dashboard status workflows', () => {
  afterAll(async () => { await pool.end() })
  async function login(email) {
    const response = await request(app).post('/api/auth/login').send({ email, password: 'Talentra123!' })
    expect(response.status).toBe(200)
    return { Authorization: `Bearer ${response.body.token}` }
  }
  it('records a single history event and rejects an invalid bulk update atomically', async () => {
    const admin = await login('admin1@example.com')
    const candidate = await login('candidate1@example.com')
    const [[application]] = await pool.query('SELECT application_id, status FROM applications ORDER BY application_id LIMIT 1')
    const id = application.application_id
    const status = application.status === 'SHORTLISTED' ? 'APPLIED' : 'SHORTLISTED'
    const [[before]] = await pool.query('SELECT COUNT(*) AS count FROM application_status_history WHERE application_id = ?', [id])
    expect((await request(app).patch(`/api/applications/${id}/status`).set(candidate).send({ status })).status).toBe(403)
    expect((await request(app).patch('/api/recruiter/applications/bulk-status').set(admin)
      .send({ applicationIds: [id, 2147483647], status })).status).toBe(404)
    const [[unchanged]] = await pool.query('SELECT status FROM applications WHERE application_id = ?', [id])
    expect(unchanged.status).toBe(application.status)
    expect((await request(app).patch(`/api/applications/${id}/status`).set(admin).send({ status })).status).toBe(200)
    expect((await request(app).patch('/api/recruiter/applications/bulk-status').set(admin)
      .send({ applicationIds: [id], status })).status).toBe(200)
    const [[after]] = await pool.query('SELECT COUNT(*) AS count FROM application_status_history WHERE application_id = ?', [id])
    expect(Number(after.count) - Number(before.count)).toBe(1)
    const [[event]] = await pool.query(
      'SELECT old_status, new_status FROM application_status_history WHERE application_id = ? ORDER BY history_id DESC LIMIT 1', [id],
    )
    expect(event).toMatchObject({ old_status: application.status, new_status: status })
  }, 30000)

  it('marks only the signed-in account notifications as read', async () => {
    const admin = await login('admin1@example.com')
    const candidate = await login('candidate1@example.com')
    const [[users]] = await pool.query(
      "SELECT MAX(CASE WHEN email = 'admin1@example.com' THEN user_id END) AS admin_id, MAX(CASE WHEN email = 'candidate1@example.com' THEN user_id END) AS candidate_id FROM users",
    )
    await pool.query(
      `INSERT INTO notifications (user_id, notification_type_id, title, message)
       SELECT ?, notification_type_id, 'Test notification', 'Read test' FROM notification_types WHERE type_name = 'APPLICATION_STATUS'
       UNION ALL SELECT ?, notification_type_id, 'Test notification', 'Read test' FROM notification_types WHERE type_name = 'APPLICATION_STATUS'`,
      [users.admin_id, users.candidate_id],
    )
    expect((await request(app).patch('/api/notifications/read').set(admin)).status).toBe(200)
    const notifications = await request(app).get('/api/notifications').set(candidate)
    expect(notifications.body.some((item) => item.title === 'Test notification' && !item.read_at)).toBe(true)
    expect((await request(app).patch('/api/notifications/read').set(candidate)).status).toBe(200)
    const read = await request(app).get('/api/notifications').set(candidate)
    expect(read.body.filter((item) => item.title === 'Test notification').every((item) => item.read_at)).toBe(true)
  }, 30000)

  it('prevents duplicate consultant shortlists', async () => {
    const consultant = await login('consultant1@example.com')
    const requests = await request(app).get('/api/consultant/sourcing').set(consultant)
    expect(requests.status).toBe(200)
    const sourcing = requests.body[0]
    expect(sourcing).toBeTruthy()
    const [[candidate]] = await pool.query(
      'SELECT candidate_id FROM candidates c WHERE NOT EXISTS (SELECT 1 FROM consultant_shortlists s WHERE s.sourcing_id = ? AND s.candidate_id = c.candidate_id) ORDER BY candidate_id LIMIT 1',
      [sourcing.sourcing_id],
    )
    const path = `/api/consultant/sourcing/${sourcing.sourcing_id}/shortlist`
    const payload = { candidateId: candidate.candidate_id }
    expect((await request(app).post(path).set(consultant).send(payload)).status).toBe(201)
    expect((await request(app).post(path).set(consultant).send(payload)).status).toBe(409)
  }, 30000)

  it('provisions a role profile and invalidates previous access when an admin changes a role', async () => {
    const admin = await login('admin1@example.com')
    const email = `dashboard-role-${Date.now()}@example.com`
    const created = await request(app).post('/api/auth/register').send({
      fullName: 'Dashboard Test', email, password: 'Talentra123!', roleName: 'CANDIDATE',
    })
    expect(created.status).toBe(201)
    const old = { Authorization: `Bearer ${created.body.token}` }
    const userId = created.body.user.userId
    expect((await request(app).patch(`/api/admin/users/${userId}/role`).set(admin).send({ roleName: 'RECRUITER' })).status).toBe(200)
    expect((await request(app).get('/api/profile').set(old)).status).toBe(401)
    expect((await request(app).post('/api/auth/refresh').send({ refreshToken: created.body.refreshToken })).status).toBe(401)
    const signedIn = await request(app).post('/api/auth/login').send({ email, password: 'Talentra123!' })
    expect(signedIn.body.user.recruiterId).toBeTruthy()
    expect((await request(app).get('/api/recruiter/dashboard').set({ Authorization: `Bearer ${signedIn.body.token}` })).status).toBe(200)
    expect((await request(app).patch(`/api/admin/users/${userId}/role`).set(admin).send({ roleName: 'CANDIDATE' })).status).toBe(200)
    expect((await request(app).get('/api/profile').set(old)).status).toBe(401)
  }, 30000)
})
