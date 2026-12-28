import { describe, expect, it } from 'vitest'
import { validateJobFeed } from '../../scripts/validateJobFeed.js'
import { buildInterviewCalendar } from '../portalFeatures.js'

const listing = {
  externalId: 'test-1', companyName: 'Example', title: 'Analyst', location: 'Remote',
  type: 'Full-time', description: 'Test listing', sourceUrl: 'https://example.com/listing',
  applyUrl: 'https://example.com/apply', postedOn: '2026-01-01', expiresOn: '2026-02-01',
  salaryMin: 100, salaryMax: 200, currency: 'INR', skills: ['SQL'],
}

describe('licensed feed validation', () => {
  it('normalizes a complete listing', () => {
    expect(validateJobFeed({ source: 'Test', listings: [listing] }).listings[0]).toMatchObject({
      externalId: 'test-1', companyName: 'Example', skills: ['SQL'], salaryMax: 200,
    })
  })
  it('rejects duplicate IDs and invalid dates or salary ranges', () => {
    expect(() => validateJobFeed({ source: 'Test', listings: [listing, listing] })).toThrow('Duplicate')
    expect(() => validateJobFeed({ source: 'Test', listings: [{ ...listing, expiresOn: '2026-02-31' }] })).toThrow('dates')
    expect(() => validateJobFeed({ source: 'Test', listings: [{ ...listing, salaryMax: 50 }] })).toThrow('salary')
  })
})

describe('calendar export', () => {
  it('exports UTC start and end times with escaped text', () => {
    const calendar = buildInterviewCalendar({
      id: 7, scheduled_at: '2026-01-01T10:00:00Z', duration_minutes: 30,
      job_title: 'Engineer, Data', company_name: 'Example',
    }, new Date('2026-01-01T09:00:00Z'))
    expect(calendar).toContain('DTSTART:20260101T100000Z')
    expect(calendar).toContain('DTEND:20260101T103000Z')
    expect(calendar).toContain('Engineer\\, Data')
  })
})
