import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, pool } from '../server.js'

// Run separately against a disposable seeded database because this changes a sample listing.
describe.skipIf(process.env.RUN_TRUST_INTEGRATION !== '1')('listing trust workflow', () => {
  afterAll(async () => { await pool.end() })
  it('requires evidence and matching approved hosts, then hides and restores a reported listing', async () => {
    async function login(email) {
      const result = await request(app).post('/api/auth/login').send({ email, password: 'Talentra123!' })
      expect(result.status).toBe(200)
      return { Authorization: `Bearer ${result.body.token}` }
    }
    const admin = await login('admin1@example.com')
    const candidate = await login('candidate1@example.com')
    expect((await request(app).get('/api/health/ready')).status).toBe(200)
    expect((await request(app).get('/api/admin/operations').set(candidate)).status).toBe(403)
    expect((await request(app).get('/api/admin/operations').set(admin)).body.routes).toBeInstanceOf(Array)
    const [[job]] = await pool.query(`SELECT j.job_id, j.company_id, j.job_title FROM job_postings j
      LEFT JOIN job_listing_sources s ON s.job_id = j.job_id
      WHERE j.availability_status = 'OPEN' AND s.job_id IS NULL LIMIT 1`)
    await pool.query(`INSERT INTO job_listing_sources
      (job_id, source_name, external_id, source_url, apply_url, listing_location, expires_on)
      VALUES (?, 'test:board', 'trust-test', 'https://jobs.example.org/role', 'https://apply.example.org/role', 'Remote', '2099-12-31')`, [job.job_id])
    const detail = () => request(app).get(`/api/jobs/${job.job_id}`)
    expect(Number((await detail()).body.verified_source)).toBe(0)
    expect((await request(app).put(`/api/admin/trust/companies/${job.company_id}`).set(candidate)
      .send({ verified: true, evidence: 'Review ticket 123' })).status).toBe(403)
    expect((await request(app).put(`/api/admin/trust/companies/${job.company_id}`).set(admin)
      .send({ verified: true, evidence: 'Review ticket 123' })).status).toBe(200)
    const source = { companyId: job.company_id, sourceName: 'test:board', sourceHost: 'jobs.example.org',
      applyHost: 'wrong.example.org', enabled: true, evidence: 'Source review ticket 123' }
    expect((await request(app).put('/api/admin/trust/sources').set(admin).send(source)).status).toBe(200)
    expect(Number((await detail()).body.verified_source)).toBe(0)
    expect((await request(app).put('/api/admin/trust/sources').set(admin).send({ ...source, applyHost: 'apply.example.org' })).status).toBe(200)
    expect(Number((await detail()).body.verified_source)).toBe(1)
    const verified = await request(app).get('/api/jobs').query({ verified: '1' })
    expect(verified.body.map((item) => item.job_id)).toContain(job.job_id)
    const report = await request(app).post(`/api/jobs/${job.job_id}/report`).set(candidate)
      .send({ reason: 'MISLEADING', details: 'Listing information needs review' })
    expect(report.status).toBe(201)
    const queue = await request(app).get('/api/admin/trust').set(admin)
    const entry = queue.body.reports.find((row) => row.job_id === job.job_id)
    expect((await request(app).patch(`/api/admin/trust/reports/${entry.report_id}`).set(admin)
      .send({ decision: 'HIDDEN', note: 'Confirmed misleading listing' })).status).toBe(200)
    expect((await detail()).status).toBe(404)
    expect((await request(app).get('/api/jobs').query({ verified: '1' })).body.map((item) => item.job_id)).not.toContain(job.job_id)
    const search = await request(app).get('/api/search/jobs').query({ q: job.job_title })
    expect(search.status).toBe(200)
    expect(search.body.jobs.map((item) => item.job_id)).not.toContain(job.job_id)
    expect((await request(app).post('/api/saved').set(candidate).send({ jobId: job.job_id })).status).toBe(404)
    expect((await request(app).put(`/api/admin/trust/jobs/${job.job_id}/visibility`).set(admin)
      .send({ hidden: false, note: 'Corrected and reviewed' })).status).toBe(200)
    expect((await detail()).status).toBe(200)
    const [[audit]] = await pool.query('SELECT COUNT(*) AS count FROM trust_audit_events')
    expect(Number(audit.count)).toBeGreaterThanOrEqual(4)
  }, 30000)
})
