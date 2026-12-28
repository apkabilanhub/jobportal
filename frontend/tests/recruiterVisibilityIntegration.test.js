import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import request from 'supertest'
import { app, pool } from '../server.js'

// This workflow creates accounts and uploads files. Use a disposable database.
describe.skipIf(process.env.RUN_RECRUITER_VISIBILITY !== '1')('candidate to recruiter workflow', () => {
  afterAll(async () => { await pool.end() })
  const auth = (token) => ({ Authorization: `Bearer ${token}` })
  async function login(email) {
    const result = await request(app).post('/api/auth/login').send({ email, password: 'Talentra123!' })
    expect(result.status).toBe(200)
    return auth(result.body.token)
  }

  it('shows submitted applications and private resumes only to the assigned hiring team', async () => {
    const recruiter = await login('recruiter1@example.com')
    const otherRecruiter = await login('recruiter2@example.com')
    const employer = await login('employer1@example.com')
    const admin = await login('admin1@example.com')
    const inbox = await request(app).get('/api/applications').set(recruiter)
    expect(inbox.status).toBe(200)
    expect(inbox.body.filter((a) => a.submitted_via === 'DEMO').length).toBeGreaterThanOrEqual(5)

    const [[assigned]] = await pool.query(
      `SELECT j.job_id FROM job_postings j JOIN recruiters r ON r.recruiter_id = j.recruiter_id
       WHERE r.email = 'recruiter1@example.com' AND j.availability_status = 'OPEN'
         AND NOT EXISTS (SELECT 1 FROM job_listing_sources s WHERE s.job_id = j.job_id)
         AND NOT EXISTS (SELECT 1 FROM job_trust_visibility v WHERE v.job_id = j.job_id AND v.hidden = TRUE)
       ORDER BY j.job_id LIMIT 1`,
    )
    const [[routed]] = await pool.query(
      'SELECT job_id FROM demo_recruiter_job_assignments ORDER BY job_id LIMIT 1',
    )
    const [[company]] = await pool.query(
      `SELECT oc.company_id FROM organisation_company oc JOIN recruiters r
       ON r.organisation_id = oc.organisation_id WHERE r.email = 'recruiter1@example.com' LIMIT 1`,
    )
    expect(assigned).toBeTruthy()
    expect(routed).toBeTruthy()
    const email = `workflow-${randomUUID()}@example.com`
    const password = 'Talentra123!'
    const registration = await request(app).post('/api/auth/register').send({
      fullName: 'Workflow Candidate', email, password, roleName: 'CANDIDATE', city: 'Chennai',
    })
    expect(registration.status).toBe(201)
    const candidate = auth(registration.body.token)
    const signedIn = await request(app).post('/api/auth/login').send({ email, password })
    expect(signedIn.status).toBe(200)
    const refresh = await request(app).post('/api/auth/refresh').send({ refreshToken: signedIn.body.refreshToken })
    expect(refresh.status).toBe(200)

    const pdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\n%%EOF\n')
    const upload = await request(app).post('/api/resume/upload').set(candidate)
      .attach('resume', pdf, { filename: 'workflow.pdf', contentType: 'application/pdf' })
    expect(upload.status).toBe(201)
    const resumeUrl = upload.body.resumeUrl
    expect((await request(app).get(resumeUrl).set(candidate)).status).toBe(200)
    expect((await request(app).get(resumeUrl).set(recruiter)).status).toBe(404)
    const payload = { resumeUrl, coverLetter: 'I have relevant experience for this role.', consent: true }
    expect((await request(app).post('/api/applications').set(candidate).send({ ...payload, jobId: assigned.job_id, consent: false })).status).toBe(400)
    expect((await request(app).post('/api/applications').set(candidate).send({ ...payload, jobId: assigned.job_id })).status).toBe(201)
    expect((await request(app).post('/api/applications').set(candidate).send({ ...payload, jobId: assigned.job_id })).status).toBe(409)
    expect((await request(app).post('/api/applications').set(candidate).send({ ...payload, jobId: routed.job_id })).status).toBe(201)
    const posted = await request(app).post('/api/jobs').set(employer).send({
      companyId: company.company_id, jobTitle: 'Workflow employer role', salaryMin: 100, salaryMax: 200,
    })
    expect(posted.status).toBe(201)
    expect((await request(app).post('/api/applications').set(candidate).send({ ...payload, jobId: posted.body.jobId })).status).toBe(201)

    const [recruiterApps, employerApps, adminApps, otherApps, ownApps] = await Promise.all([
      recruiter, employer, admin, otherRecruiter, candidate,
    ].map((headers) => request(app).get('/api/applications').set(headers)))
    for (const result of [recruiterApps, employerApps, adminApps, otherApps, ownApps]) expect(result.status).toBe(200)
    const assignedApp = recruiterApps.body.find((a) => a.job_id === assigned.job_id && a.first_name === 'Workflow')
    const routedApp = recruiterApps.body.find((a) => a.job_id === routed.job_id && a.first_name === 'Workflow')
    expect(assignedApp).toBeTruthy()
    expect(routedApp).toMatchObject({ demo_routed: 1 })
    expect(employerApps.body.some((a) => a.application_id === assignedApp.application_id)).toBe(true)
    expect(adminApps.body.some((a) => a.application_id === routedApp.application_id)).toBe(true)
    expect(otherApps.body.some((a) => a.application_id === routedApp.application_id)).toBe(false)
    expect(ownApps.body).toHaveLength(3)
    expect(recruiterApps.body.some((a) => a.job_id === posted.body.jobId)).toBe(true)
    const directory = await request(app).get('/api/candidates').set(recruiter)
    const otherDirectory = await request(app).get('/api/candidates').set(otherRecruiter)
    expect(directory.status).toBe(200)
    expect(directory.body.some((c) => c.candidate_id === registration.body.user.candidateId)).toBe(true)
    expect(otherDirectory.body.some((c) => c.candidate_id === registration.body.user.candidateId)).toBe(false)
    expect((await request(app).get(resumeUrl).set(recruiter)).status).toBe(200)
    expect((await request(app).get(resumeUrl).set(otherRecruiter)).status).toBe(404)
    expect((await request(app).patch(`/api/applications/${routedApp.application_id}/status`).set(otherRecruiter).send({ status: 'SHORTLISTED' })).status).toBe(404)
    expect((await request(app).patch(`/api/applications/${routedApp.application_id}/status`).set(recruiter).send({ status: 'SHORTLISTED' })).status).toBe(200)
    const dashboard = await request(app).get('/api/recruiter/dashboard').set(recruiter)
    expect(dashboard.status).toBe(200)
    expect(dashboard.body.jobs.some((j) => j.job_id === routed.job_id && Number(j.applications) > 0)).toBe(true)
    const notices = await request(app).get('/api/notifications').set(recruiter)
    expect(notices.body.some((n) => n.title === 'New candidate application')).toBe(true)
    expect((await request(app).get('/api/conversations').set(recruiter)).body.some((a) => a.application_id === routedApp.application_id)).toBe(true)
    expect((await request(app).patch(`/api/applications/${routedApp.application_id}/withdraw`).set(candidate)).status).toBe(200)
  }, 60000)
})
