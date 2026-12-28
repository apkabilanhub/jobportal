import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, pool } from '../server.js'

afterAll(async () => {
  await pool.end()
})

describe('Job Portal API', () => {
  it('reports database health', async () => {
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect(response.body.status).toBe('ok')
    expect(response.headers['content-security-policy']).toContain('img-src')
    expect(response.headers['content-security-policy']).toContain('https://www.google.com')
  })

  it('returns open jobs', async () => {
    const response = await request(app).get('/api/jobs')
    expect(response.status).toBe(200)
    expect(Array.isArray(response.body)).toBe(true)
  })

  it('serves 500 real-company profiles with exactly two open roles each', async () => {
    const response = await request(app).get('/api/companies')
    expect(response.status).toBe(200)
    expect(response.body).toHaveLength(500)
    expect(new Set(response.body.map(({ company_name }) => company_name.toLowerCase())).size).toBe(500)
    expect(response.body.every(({ open_roles }) => Number(open_roles) === 2)).toBe(true)
  })

  it('authenticates a demo candidate', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    expect(response.status).toBe(200)
    expect(response.body.token).toBeTypeOf('string')
    expect(response.body.user.roleName).toBe('CANDIDATE')
  })

  it('loads the candidate dashboard data from authenticated workspace endpoints', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    expect(login.status).toBe(200)
    const token = login.body.token
    const responses = await Promise.all([
      request(app).get('/api/applications').set('Authorization', `Bearer ${token}`),
      request(app).get(`/api/candidates/${login.body.user.candidateId}/matches`).set('Authorization', `Bearer ${token}`),
      request(app).get('/api/profile').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/resume').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/saved').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/notifications').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/wallet').set('Authorization', `Bearer ${token}`),
      request(app).get('/api/subscriptions').set('Authorization', `Bearer ${token}`),
    ])
    expect(responses.map((response) => response.status)).toEqual([200, 200, 200, 200, 200, 200, 200, 200])
    expect(Array.isArray(responses[0].body)).toBe(true)
    expect(Array.isArray(responses[1].body)).toBe(true)
    expect(responses[2].body).toHaveProperty('candidate_id')
    expect(responses[3].body).toHaveProperty('resumes')
    expect(Array.isArray(responses[4].body)).toBe(true)
  })

  it('rejects invalid credentials', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'wrong-password',
    })
    expect(response.status).toBe(401)
  })

  it('requires authentication for profile access', async () => {
    const response = await request(app).get('/api/profile')
    expect(response.status).toBe(401)
  })

  it('requires authentication for resume downloads', async () => {
    const response = await request(app).get('/api/resume/1/download')
    expect(response.status).toBe(401)
  })

  it('does not expose uploaded resumes from a public static path', async () => {
    const response = await request(app).get('/uploads/resume.pdf')
    expect(response.status).toBe(404)
  })

  it('limits candidate application results to the signed-in candidate', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    const response = await request(app)
      .get('/api/applications?candidateId=2')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(response.status).toBe(200)
    expect(response.body.every((application) => Number(application.candidate_id) === Number(login.body.user.candidateId))).toBe(true)
  })

  it('aggregates career roadmap skills by role without company details', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    const [[job]] = await pool.query("SELECT job_title FROM job_postings WHERE availability_status = 'OPEN' ORDER BY job_id LIMIT 1")
    const response = await request(app)
      .get(`/api/career-roadmap?role=${encodeURIComponent(job.job_title)}`)
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(response.status).toBe(200)
    expect(response.body.job).toMatchObject({ job_title: expect.any(String), open_role_count: expect.any(Number) })
    expect(response.body.job).not.toHaveProperty('company_name')
    expect(response.body).toHaveProperty('steps')
  })

  it('rotates refresh tokens', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    const firstRefresh = login.body.refreshToken
    const rotated = await request(app).post('/api/auth/refresh').send({ refreshToken: firstRefresh })
    expect(rotated.status).toBe(200)
    expect(rotated.body.refreshToken).not.toBe(firstRefresh)
    const rotatedAgain = await request(app).post('/api/auth/refresh').send({ refreshToken: rotated.body.refreshToken })
    expect(rotatedAgain.status).toBe(200)
    expect(rotatedAgain.body.refreshToken).not.toBe(rotated.body.refreshToken)
    const reused = await request(app).post('/api/auth/refresh').send({ refreshToken: firstRefresh })
    expect(reused.status).toBe(401)
  })

  it('completes password reset and allows login with the new password', async () => {
    const email = `reset-${Date.now()}@example.com`
    const registered = await request(app).post('/api/auth/register').send({
      fullName: 'Reset Test',
      email,
      password: 'OldPassword123!',
      roleName: 'CANDIDATE',
    })
    expect(registered.status).toBe(201)
    const requested = await request(app).post('/api/auth/password-reset/request').send({ email })
    expect(requested.status).toBe(200)
    expect(requested.body.resetToken).toBeTypeOf('string')
    const completed = await request(app).post('/api/auth/password-reset/complete').send({
      token: requested.body.resetToken,
      password: 'NewPassword123!',
    })
    expect(completed.status).toBe(200)
    const login = await request(app).post('/api/auth/login').send({
      email,
      password: 'NewPassword123!',
    })
    expect(login.status).toBe(200)
  })

  it('loads wallet and subscription data for an authenticated account', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    const wallet = await request(app)
      .get('/api/wallet')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(wallet.status).toBe(200)
    expect(wallet.body).toHaveProperty('balance')
    const subscriptions = await request(app)
      .get('/api/subscriptions')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(subscriptions.status).toBe(200)
    expect(Array.isArray(subscriptions.body.plans)).toBe(true)
  })

  it('loads administration users for an admin account', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'admin1@example.com',
      password: 'Talentra123!',
    })
    const response = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(response.status).toBe(200)
    expect(Array.isArray(response.body)).toBe(true)
    const candidates = await request(app)
      .get('/api/candidates')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(candidates.status).toBe(200)
    expect(Array.isArray(candidates.body)).toBe(true)
    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(overview.status).toBe(200)
    expect(overview.body.stats).toMatchObject({
      companies: expect.any(Number),
      jobs: expect.any(Number),
    })
  })

  it('loads the recruiter dashboard with status counts and assigned sample jobs', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'recruiter1@example.com',
      password: 'Talentra123!',
    })
    expect(login.status).toBe(200)
    const response = await request(app)
      .get('/api/recruiter/dashboard')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(response.status).toBe(200)
    expect(response.body).toHaveProperty('jobs')
    expect(response.body).toHaveProperty('statuses')
    expect(response.body.jobs.length).toBeGreaterThan(0)
  })

  it('creates a demo payment order and credits the wallet', async () => {
    const login = await request(app).post('/api/auth/login').send({
      email: 'candidate1@example.com',
      password: 'Talentra123!',
    })
    const idempotencyKey = `test-${Date.now()}`
    const order = await request(app)
      .post('/api/payments/create-order')
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({ amount: 100, currency: 'INR', idempotencyKey })
    expect(order.status).toBe(201)
    const webhook = await request(app)
      .post('/api/payments/webhook')
      .send({ idempotencyKey, status: 'SUCCEEDED' })
    expect(webhook.status).toBe(200)
    const wallet = await request(app)
      .get('/api/wallet')
      .set('Authorization', `Bearer ${login.body.token}`)
    expect(wallet.status).toBe(200)
    expect(Number(wallet.body.balance)).toBeGreaterThanOrEqual(100)
  })
})
