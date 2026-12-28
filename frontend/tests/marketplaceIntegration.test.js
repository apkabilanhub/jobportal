import { afterAll, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { app, pool } from '../server.js'
import { createCalendarSync } from '../calendarSync.js'

// Run only against a disposable database initialized with the schema, seed and migration.
describe.skipIf(process.env.RUN_MARKETPLACE_INTEGRATION !== '1')('marketplace workflows', () => {
  afterAll(async () => { await pool.end() })
  it('coordinates an application, shortlist, conversation, alert and interview', async () => {
    async function login(email) {
      const result = await request(app).post('/api/auth/login').send({ email, password: 'Talentra123!' })
      expect(result.status).toBe(200)
      return { Authorization: `Bearer ${result.body.token}` }
    }
    const candidate = await login('candidate1@example.com')
    const recruiter = await login('recruiter1@example.com')
    const employer = await login('employer1@example.com')
    const conversations = await request(app).get('/api/conversations').set(candidate)
    expect(conversations.status).toBe(200)
    const id = conversations.body[0].application_id
    expect((await request(app).post(`/api/conversations/${id}`).set(candidate).send({ message: 'Hello from candidate' })).status).toBe(201)
    const messages = await request(app).get(`/api/conversations/${id}`).set(candidate)
    expect(messages.body.some((message) => message.message_text === 'Hello from candidate')).toBe(true)
    const applications = await request(app).get('/api/applications').set(recruiter)
    const assigned = applications.body[0].application_id
    expect((await request(app).put(`/api/recruiter/shortlist/${assigned}`).set(recruiter).send({ saved: true })).status).toBe(200)
    expect((await request(app).get('/api/recruiter/shortlist').set(recruiter)).body).toContain(assigned)
    expect((await request(app).post('/api/job-alerts').set(candidate).send({ keyword: 'Analyst' })).status).toBe(201)
    expect((await request(app).get('/api/job-alerts').set(candidate)).body.alerts.length).toBeGreaterThan(0)
    expect((await request(app).put('/api/profile/skills').set(candidate).send({ skills: ['SQL', 'Python'] })).status).toBe(200)
    expect((await request(app).post('/api/profile/history/experience').set(candidate).send({
      jobTitle: 'Analyst', organisation: 'Example', startDate: '2020-01-01', current: true,
    })).status).toBe(201)
    const history = await request(app).get('/api/profile/history').set(candidate)
    expect(history.status).toBe(200)
    expect(history.body.records.experience[0]).toMatchObject({ jobTitle: 'Analyst', current: true })
    expect((await request(app).get('/api/employer/dashboard').set(employer)).status).toBe(200)
    expect((await request(app).get('/api/recruitment/analytics').set(recruiter)).status).toBe(200)
    const scheduled = await request(app).post(`/api/recruiter/applications/${id}/interviews`).set(recruiter)
      .send({ scheduledAt: '2030-01-10T10:00:00Z', durationMinutes: 30 })
    expect(scheduled.status).toBe(201)
    const interviews = await request(app).get('/api/my-interviews').set(candidate)
    expect(interviews.status).toBe(200)
    expect((await request(app).put(`/api/my-interviews/${interviews.body[0].id}/response`).set(candidate).send({ response: 'ACCEPTED' })).status).toBe(200)
    const [[interview]] = await pool.query('SELECT id FROM interview_schedule WHERE application_id = ? ORDER BY id DESC LIMIT 1', [id])
    const worker = createCalendarSync(pool, { error: () => {} }, { GOOGLE_CALENDAR_ACCESS_TOKEN: 'test', GOOGLE_CALENDAR_ID: 'shared' })
    const fetcher = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: `talentra${interview.id}` }) })
    vi.stubGlobal('fetch', fetcher)
    try {
      await worker.enqueue(interview.id)
      await worker.run()
      const [[state]] = await pool.query("SELECT state FROM calendar_sync_events WHERE interview_id = ? AND provider = 'google'", [interview.id])
      expect(state.state).toBe('SYNCED')
      expect(fetcher).toHaveBeenCalledOnce()
      expect((await request(app).patch(`/api/recruiter/interviews/${interview.id}`).set(recruiter).send({ cancel: true })).status).toBe(200)
      await worker.enqueue(interview.id)
      await worker.run()
      const [[cancelled]] = await pool.query("SELECT state FROM calendar_sync_events WHERE interview_id = ? AND provider = 'google'", [interview.id])
      expect(cancelled.state).toBe('DELETED')
    } finally { vi.unstubAllGlobals() }
  })
  it('assigns a company and publishes a sourced listing into search and alerts', async () => {
    async function login(email) {
      const result = await request(app).post('/api/auth/login').send({ email, password: 'Talentra123!' })
      expect(result.status).toBe(200)
      return { Authorization: `Bearer ${result.body.token}` }
    }
    const admin = await login('admin1@example.com')
    const employer = await login('employer3@example.com')
    const candidate = await login('candidate1@example.com')
    const companies = (await request(app).get('/api/companies')).body
    const company = companies.find((row) => row.company_name === 'Wipro')
    const users = (await request(app).get('/api/admin/users').set(admin)).body
    const user = users.find((row) => row.email === 'employer3@example.com')
    expect((await request(app).post('/api/admin/company-assignments').set(admin).send({ userId: user.user_id, companyId: company.company_id })).status).toBe(200)
    const posted = await request(app).post('/api/jobs').set(employer).send({
      companyId: company.company_id, jobTitle: 'Integration Employer Role', jobType: 'Full-time',
      experienceRequired: 1, salaryMin: 100, salaryMax: 200, jobDescription: 'Integration test role',
    })
    expect(posted.status).toBe(201)
    const detail = await request(app).get(`/api/jobs/${posted.body.jobId}`)
    expect(detail.body.company_name).toBe('Wipro')
    expect((await request(app).post('/api/job-alerts').set(candidate).send({ keyword: 'Feed Integration' })).status).toBe(201)
    const directory = await mkdtemp(path.join(tmpdir(), 'talentra-feed-'))
    try {
      const file = path.join(directory, 'feed.json')
      await writeFile(file, JSON.stringify({ source: 'Test provider', listings: [{
        externalId: 'test-1', companyName: 'Wipro', title: 'Feed Integration Analyst', location: 'Remote',
        type: 'Full-time', description: 'Test listing', sourceUrl: 'https://example.com/listing',
        applyUrl: 'https://example.com/apply', postedOn: '2026-01-01', expiresOn: '2099-12-31',
        salaryMin: 100, salaryMax: 200, currency: 'USD', skills: ['SQL'],
      }] }))
      await promisify(execFile)('node', ['../scripts/importJobFeed.js', file, '--apply'], { cwd: process.cwd() })
      const jobs = await request(app).get('/api/jobs').query({ q: 'Feed Integration' })
      expect(jobs.status).toBe(200)
      expect(jobs.body[0]).toMatchObject({ source_name: 'Test provider', city: 'Remote', currency_code: 'USD' })
      const salaryFilter = await request(app).get('/api/jobs').query({ q: 'Feed Integration', minSalary: 50 })
      expect(salaryFilter.body).toHaveLength(0)
      const alerts = await request(app).get('/api/job-alerts').set(candidate)
      expect(alerts.body.matches.some((match) => match.job_id === jobs.body[0].job_id)).toBe(true)
      const profile = await request(app).get('/api/profile').set(candidate)
      const matches = await request(app).get(`/api/candidates/${profile.body.candidate_id}/matches`).set(candidate)
      expect(matches.status).toBe(200)
      expect(matches.body.find((match) => match.job_id === jobs.body[0].job_id)).toMatchObject({ salary_score: '50.00' })
      const weights = { skills: 40, experience: 25, education: 15, location: 10, salary: 10, activity: 20 }
      expect((await request(app).put('/api/match-preferences').set(candidate).send(weights)).status).toBe(200)
      const personalized = await request(app).get(`/api/candidates/${profile.body.candidate_id}/matches`).set(candidate)
      expect(personalized.status).toBe(200)
      expect(personalized.body[0]).toHaveProperty('activity_score')
    } finally { await rm(directory, { recursive: true, force: true }) }
  }, 30000)
})
