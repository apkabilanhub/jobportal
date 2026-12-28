import { describe, expect, it, vi } from 'vitest'
import { boardSource, fetchBoard } from '../../scripts/atsJobBoards.js'
import { syncCalendarEvent } from '../calendarSync.js'
import { migrationId, planPostgresRehearsal } from '../../scripts/postgresRehearsal.js'

const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

describe('authorized board imports', () => {
  it('normalizes a complete Greenhouse board and rejects incomplete responses', async () => {
    const board = { provider: 'greenhouse', board: 'example', companyName: 'Example' }
    const fetcher = vi.fn().mockResolvedValue(response({ meta: { total: 1 }, jobs: [{
      id: 10, title: 'Engineer', location: { name: 'Remote' }, content: '&lt;p&gt;Build &amp; maintain&lt;/p&gt;', absolute_url: 'https://example.com/job',
    }] }))
    const feed = await fetchBoard(board, fetcher, new Date('2026-01-01T00:00:00Z'))
    expect(feed).toMatchObject({ source: 'greenhouse:example', listings: [{ externalId: '10', description: 'Build & maintain', expiresOn: '2026-01-08' }] })
    await expect(fetchBoard(board, async () => response({ meta: { total: 2 }, jobs: [] }))).rejects.toThrow('Incomplete')
  })
  it('pages Lever and rejects repeated IDs', async () => {
    const board = { provider: 'lever', board: 'example', companyName: 'Example', region: 'eu' }
    const job = (id) => ({ id: String(id), text: 'Engineer', descriptionPlain: 'Build', hostedUrl: 'https://example.com/job', applyUrl: 'https://example.com/apply' })
    const first = Array.from({ length: 100 }, (_, index) => job(index))
    const fetcher = vi.fn().mockResolvedValueOnce(response(first)).mockResolvedValueOnce(response([job(100)]))
    expect((await fetchBoard(board, fetcher)).listings).toHaveLength(101)
    expect(fetcher.mock.calls[1][0]).toContain('api.eu.lever.co')
    await expect(fetchBoard(board, vi.fn().mockResolvedValueOnce(response(first)).mockResolvedValueOnce(response([job(1)])))).rejects.toThrow('Repeated')
    expect(() => boardSource({ ...board, board: '../other' })).toThrow()
  })
})

describe('calendar adapters', () => {
  const interview = { id: 42, start_epoch: 1800000000, duration_minutes: 45, job_title: 'Engineer', company_name: 'Example', interview_status: 'SCHEDULED' }
  it('creates and updates Google events, including a no-content update', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(response({ id: 'talentra42' })).mockResolvedValueOnce(response(null, 204))
    const config = { token: 'test', calendarId: 'shared' }
    expect(await syncCalendarEvent('google', config, interview, fetcher)).toBe('talentra42')
    expect(await syncCalendarEvent('google', config, { ...interview, external_event_id: 'talentra42' }, fetcher)).toBe('talentra42')
    expect(fetcher.mock.calls.map((call) => call[1].method)).toEqual(['POST', 'PATCH'])
  })
  it('accepts already-removed Microsoft events on cancellation', async () => {
    const fetcher = vi.fn().mockResolvedValue(response(null, 404))
    expect(await syncCalendarEvent('microsoft', { token: 'test' }, { ...interview, external_event_id: 'event', interview_status: 'CANCELLED' }, fetcher)).toBeNull()
    expect(fetcher.mock.calls[0][1].method).toBe('DELETE')
  })
})

describe('PostgreSQL rehearsal', () => {
  const owner = '11111111-1111-4111-8111-111111111111', candidate = '22222222-2222-4222-8222-222222222222'
  const data = {
    companies: [{ company_id: 1, company_name: "Example's", company_description: 'Company' }],
    jobs: [{ job_id: 2, company_id: 1, job_title: 'Engineer', job_type: 'Full-time', availability_status: 'OPEN', job_description: 'Work', posted_date: '2026-01-01', salary_min: 1, salary_max: 2, experience_required: 1 }],
    skills: [{ job_id: 2, skill_name: 'SQL' }],
    applications: [{ application_id: 3, job_id: 2, candidate_id: 4, status: 'APPLIED', application_date: '2026-01-02', cover_letter: "I'm interested" }],
  }
  const config = { companyOwnerById: { 1: owner }, candidateById: { 4: candidate }, useCompanyOwnerForJobs: true,
    jobDefaults: { country: 'India', currency: 'INR', workMode: 'ONSITE' }, employmentTypeMap: { 'Full-time': 'FULL_TIME' },
    jobStatusMap: { OPEN: 'OPEN' }, applicationStatusMap: { APPLIED: 'SUBMITTED' } }
  it('generates stable rollback-only SQL with mapped references', () => {
    const plan = planPostgresRehearsal(data, config)
    expect(plan.blockers).toEqual([])
    expect(plan.counts).toMatchObject({ companies: 1, jobs: 1, applications: 1, skills: 1 })
    expect(plan.sql).toContain("Example''s")
    expect(plan.sql.trim().endsWith('ROLLBACK;')).toBe(true)
    expect(plan.sql).toContain(migrationId('job', 2))
    expect(migrationId('job', 2)).toBe(migrationId('job', 2))
  })
  it('reports missing mappings and incomplete external listings', () => {
    const plan = planPostgresRehearsal({ ...data, jobs: [{ ...data.jobs[0], source_name: 'provider' }] }, {})
    expect(plan.blockers.length).toBeGreaterThan(0)
    expect(plan.blockers.some((item) => item.includes('external listing'))).toBe(true)
  })
  it('retains external application links and expiry', () => {
    const plan = planPostgresRehearsal({ ...data, jobs: [{ ...data.jobs[0], source_name: 'provider', external_id: '123',
      source_url: 'https://example.com/job', apply_url: 'https://example.com/apply', expires_on: '2026-01-31' }] }, config)
    expect(plan.blockers).toEqual([])
    expect(plan.sql).toContain('https://example.com/apply')
    expect(plan.sql).toContain('2026-02-01T00:00:00.000Z')
  })
  it('maps profile history, conversations, saved jobs, timelines and attached resumes', () => {
    const plan = planPostgresRehearsal({ ...data,
      profiles: [{ candidate_id: 4, city: 'Pune', total_experience: '2.0' }],
      candidateSkills: [{ candidate_id: 4, skill_name: 'SQL' }],
      education: [{ education_id: 5, candidate_id: 4, institution: 'University', qualification: 'BSc', completion_year: 2020 }],
      experience: [{ id: 6, candidate_id: 4, organisation_name: 'Example', job_title: 'Analyst', start_date: '2021-01-01', is_current: 1 }],
      messages: [{ message_id: 7, application_id: 3, sender_user_id: 8, message_text: 'Hello', created_at: '2026-01-01' }],
      shortlists: [{ user_id: 9, application_id: 3, created_at: '2026-01-01' }],
      savedJobs: [{ id: 10, candidate_id: 4, job_id: 2, saved_at: '2026-01-01' }],
      resumes: [{ id: 11, candidate_id: 4, resume_url: 'local-file', extension: '.pdf', file_size: 10, sha256: 'a'.repeat(64) }],
      applications: [{ ...data.applications[0], resume_url: 'local-file' }],
      history: [{ history_id: 12, application_id: 3, new_status: 'SHORTLISTED', changed_at: '2026-01-03' }],
    }, { ...config, applicationStatusMap: { APPLIED: 'SUBMITTED', SHORTLISTED: 'SHORTLISTED' }, accountByUserId: {
      8: { id: candidate, role: 'CANDIDATE' }, 9: { id: owner, role: 'RECRUITER' },
    } })
    expect(plan.blockers).toEqual([])
    expect(plan.counts).toMatchObject({ profiles: 1, candidateSkills: 1, education: 1, experience: 1, messages: 1, shortlists: 1, savedJobs: 1, resumes: 1, history: 2 })
    expect(plan.sql).toContain('UPDATE candidate_applications SET resume_document_id')
  })
})
