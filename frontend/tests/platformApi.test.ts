import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('Spring API client', () => {
  it('maps Spring jobs and companies into the portal listing shape', async () => {
    const { toPortalCompany, toPortalJob } = await import('../src/api/client')
    const company = {
      id: 'company-uuid',
      name: 'Example Systems',
      slug: 'example-systems',
      description: 'Software tools',
      website: 'https://example.test',
      industry: 'Software',
      headquartersCountry: 'India',
      verified: false,
      createdAt: '2026-01-01T00:00:00Z',
    }
    const job = {
      id: 'job-uuid',
      company,
      title: 'Platform Engineer',
      description: 'Build platform services',
      responsibilities: null,
      city: 'Bengaluru',
      region: null,
      country: 'India',
      currency: 'INR',
      salaryMin: 1200000,
      salaryMax: 1800000,
      experienceMinYears: 2,
      experienceMaxYears: 5,
      employmentType: 'FULL_TIME' as const,
      workMode: 'HYBRID' as const,
      status: 'OPEN' as const,
      expiresAt: null,
      requiredSkills: ['Java', 'PostgreSQL'],
      createdAt: '2026-01-01T00:00:00Z',
    }

    expect(toPortalJob(job)).toMatchObject({
      job_id: 'job-uuid',
      company_id: 'company-uuid',
      job_title: 'Platform Engineer',
      location: 'Bengaluru, India',
      skills: 'Java, PostgreSQL',
    })
    expect(toPortalCompany(company, 2)).toMatchObject({
      company_id: 'company-uuid',
      company_name: 'Example Systems',
      open_roles: 2,
    })
  })

  it('uses the configured platform API base and returns paginated jobs', async () => {
    vi.stubEnv('VITE_PLATFORM_API_BASE_URL', 'http://localhost:8080/api/v1')
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 }),
    })))
    vi.resetModules()
    const { talentraApi } = await import('../src/api/client')

    const page = await talentraApi.jobs(new URLSearchParams({ country: 'India' }))

    expect(page.totalElements).toBe(0)
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:8080/api/v1/jobs?country=India',
      expect.objectContaining({ headers: {} }),
    )
  })

  it('surfaces the API problem detail on failed calls', async () => {
    vi.stubEnv('VITE_PLATFORM_API_BASE_URL', 'http://localhost:8080/api/v1')
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: false,
      status: 503,
      json: async () => ({ detail: 'AI service is not configured' }),
    })))
    vi.resetModules()
    const { talentraApi } = await import('../src/api/client')

    await expect(talentraApi.companies()).rejects.toThrow('AI service is not configured')
  })
})
