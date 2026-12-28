import '@testing-library/jest-dom/vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

if (typeof HTMLDialogElement !== 'undefined') {
  HTMLDialogElement.prototype.showModal ??= function showModal() { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close ??= function close() { this.removeAttribute('open') }
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    if (String(url).includes('/api/stats')) {
      return { ok: true, json: async () => ({ openJobs: 6, applications: 6, candidates: 3, companies: 3 }) }
    }
    if (String(url).includes('/api/gigs')) {
      return { ok: true, json: async () => [] }
    }
    if (String(url).includes('/api/companies')) {
      return { ok: true, json: async () => [] }
    }
    return { ok: true, json: async () => [] }
  }))
})

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
  vi.unstubAllGlobals()
})

describe('Talentra', () => {
  it.each([
    ['resume_demo.pdf', ''],
    ['/api/resume/42/download', '/api/resume/42/download'],
    ['https://example.com/resume.pdf', 'https://example.com/resume.pdf'],
  ])('only preselects a usable resume link for %s', async (savedLink, expected) => {
    localStorage.setItem('jobPortalSession', JSON.stringify({
      token: 'test', user: { userId: 1, candidateId: 1, roleName: 'CANDIDATE', fullName: 'Demo Candidate' },
    }))
    const job = { job_id: 7, job_title: 'Analyst', company_name: 'Example', job_type: 'Full-time' }
    const fetchMock = vi.fn(async (url) => ({
      ok: true,
      json: async () => url === '/api/jobs' ? [job]
        : url === '/api/resume' ? { profile: { resume_link: savedLink }, resumes: [] }
          : url === '/api/stats' ? {} : [],
    }))
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/resume', expect.anything()))
    fireEvent.click(await screen.findByRole('button', { name: 'Apply', exact: true }))
    expect(await screen.findByRole('combobox', { name: 'Uploaded resume or link *' })).toHaveValue(expected)
  })

  it('renders the job search and sign-in controls', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /work that matches your ambition/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByRole('search')).toBeInTheDocument()
  })

  it('always uses English even with an old language preference', () => {
    localStorage.setItem('talentra-language', 'ar')
    render(<App />)
    expect(document.documentElement.lang).toBe('en')
    expect(document.documentElement.dir).toBe('ltr')
    expect(screen.queryByRole('combobox', { name: /language/i })).not.toBeInTheDocument()
  })

  it('shows a sign-in prompt instead of leaving an invalid session stuck in the app', async () => {
    localStorage.setItem('jobPortalSession', JSON.stringify({
      token: 'expired-access',
      refreshToken: null,
      user: { userId: 1, candidateId: 1, roleName: 'CANDIDATE', fullName: 'Asha Kumar' },
    }))
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      if (String(url) === '/api/applications') return { ok: false, status: 401, json: async () => ({ error: 'Invalid or expired session' }) }
      if (String(url) === '/api/stats') return { ok: true, json: async () => ({}) }
      return { ok: true, json: async () => [] }
    }))

    render(<App />)

    expect(await screen.findByRole('heading', { name: 'Sign in to Talentra' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Your session expired. Sign in again to continue.')
    expect(localStorage.getItem('jobPortalSession')).toBeNull()
  })

  it('refreshes one expired session once when workspace requests return 401 together', async () => {
    localStorage.setItem('jobPortalSession', JSON.stringify({
      token: 'expired-access',
      refreshToken: 'valid-refresh',
      user: { userId: 1, candidateId: 1, roleName: 'CANDIDATE', fullName: 'Asha Kumar' },
    }))
    let refreshCount = 0
    const payloads = {
      '/api/applications': [],
      '/api/candidates/1/matches': [],
      '/api/profile': {},
      '/api/resume': { profile: {}, resumes: [] },
      '/api/saved': [],
      '/api/notifications': [],
      '/api/wallet': { balance: 0, ledger: [] },
      '/api/subscriptions': { plans: [], assignments: [] },
    }
    const fetchMock = vi.fn(async (url, options = {}) => {
      const path = String(url)
      if (path === '/api/auth/refresh') {
        refreshCount += 1
        await Promise.resolve()
        return { ok: true, json: async () => ({ token: 'fresh-access', refreshToken: 'fresh-refresh' }) }
      }
      if (path === '/api/jobs') return { ok: true, json: async () => [] }
      if (path === '/api/companies' || path === '/api/gigs') return { ok: true, json: async () => [] }
      if (path === '/api/stats') return { ok: true, json: async () => ({}) }
      const authorization = options.headers?.Authorization
      if (authorization === 'Bearer expired-access') return { ok: false, status: 401, json: async () => ({ error: 'Invalid or expired session' }) }
      return { ok: true, json: async () => payloads[path] ?? {} }
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<App />)

    await waitFor(() => expect(localStorage.getItem('jobPortalSession')).toContain('fresh-access'))
    await waitFor(() => expect(refreshCount).toBe(1))
    expect(screen.queryByRole('heading', { name: 'Sign in to Talentra' })).not.toBeInTheDocument()
  })

  it('does not restore a session when refresh finishes after sign-out', async () => {
    localStorage.setItem('jobPortalSession', JSON.stringify({
      token: 'expired', refreshToken: 'refresh',
      user: { userId: 1, candidateId: 1, roleName: 'CANDIDATE', fullName: 'Demo User' },
    }))
    let completeRefresh
    const refresh = new Promise((resolve) => { completeRefresh = resolve })
    const fetchMock = vi.fn(async (url, options = {}) => {
      if (url === '/api/auth/refresh') return refresh
      if (options.headers?.Authorization === 'Bearer expired') {
        return { ok: false, status: 401, json: async () => ({ error: 'Expired' }) }
      }
      return { ok: true, json: async () => url === '/api/stats' ? {} : [] }
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/auth/refresh', expect.anything()))
    fireEvent.click(screen.getByRole('button', { name: 'Account menu for Demo User' }))
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    await act(async () => {
      completeRefresh({ ok: true, json: async () => ({ token: 'fresh', refreshToken: 'rotated' }) })
      await refresh
    })
    expect(localStorage.getItem('jobPortalSession')).toBeNull()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
  })

  it('loads company jobs independently of the job search results', async () => {
    const fetchMock = vi.fn(async (url) => {
      const data = String(url).includes('companyId=7')
        ? [{ job_id: 2, job_title: 'Company role', company_name: 'Example', skills: '' }]
        : String(url).includes('/api/companies')
          ? [{ company_id: 7, company_name: 'Example', open_roles: 1 }]
          : String(url).includes('/api/stats') ? {} : []
      return { ok: true, json: async () => data }
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/companies'))
    fireEvent.click(screen.getByRole('button', { name: /companies/i }))
    fireEvent.click(await screen.findByRole('link', { name: 'Browse roles' }))
    expect(await screen.findByRole('heading', { name: 'Company role' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/jobs?companyId=7', expect.anything())
  })

  it('supports a salary range and marketplace-style sorting', async () => {
    const fetchMock = vi.fn(async (url) => ({
      ok: true,
      json: async () => String(url) === '/api/stats' ? {} : [],
    }))
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    fireEvent.change(screen.getByLabelText('Minimum salary (₹)'), { target: { value: '250000' } })
    fireEvent.change(screen.getByLabelText('Maximum salary (₹)'), { target: { value: '750000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Search' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/jobs?minSalary=250000&maxSalary=750000'))
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'salary-high' } })
    expect(screen.getByLabelText('Sort by')).toHaveValue('salary-high')
  })

  it('loads the selected job details by ID', async () => {
    const fetchMock = vi.fn(async (url) => {
      const path = String(url)
      const data = path === '/api/jobs/12'
        ? { job_id: 12, job_title: 'Analyst', company_name: 'Example', job_description: 'Analyze sales trends.', responsibilities: 'Prepare weekly reports.' }
        : path === '/api/jobs' ? [{ job_id: 12, job_title: 'Analyst', company_name: 'Example' }]
        : path === '/api/stats' ? {} : []
      return { ok: true, json: async () => data }
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /view job/i }))
    expect(await screen.findByText('Analyze sales trends.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/jobs/12')
  })

  it('offers a company profile and hides placeholder websites', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url) => ({
      ok: true,
      json: async () => String(url) === '/api/companies'
        ? [{ company_id: 7, company_name: 'Example', website: 'https://example.com/test', open_roles: 2 }]
        : String(url) === '/api/stats' ? {} : [],
    })))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /companies/i }))
    expect(await screen.findByRole('link', { name: 'Example' })).toHaveAttribute('href', '#company/7')
    expect(screen.queryByRole('link', { name: /visit company website/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse roles' })).toHaveAttribute('href', '#company/7')
  })

  it('shows a structured company directory with distinct real role counts and working filters', async () => {
    const companyData = [
      { company_id: 1, company_name: 'Infosys', industry: 'Information Technology', founded_year: 1981, city: 'Bengaluru', company_description: 'Digital services and consulting.', open_roles: 24 },
      { company_id: 2, company_name: 'HCLTech', industry: 'Information Technology', founded_year: 1976, city: 'Noida', company_description: 'Technology and engineering services.', open_roles: 6 },
      { company_id: 3, company_name: 'HDFC Bank', industry: 'Banking', founded_year: 1994, city: 'Mumbai', company_description: 'Retail and corporate banking services.', open_roles: 12 },
    ]
    vi.stubGlobal('fetch', vi.fn(async (url) => ({
      ok: true,
      json: async () => String(url) === '/api/companies' ? companyData : String(url) === '/api/stats' ? {} : [],
    })))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /companies/i }))

    expect(await screen.findByRole('heading', { name: 'Find a team that fits your next move.' })).toBeInTheDocument()
    expect(screen.getByRole('note')).toHaveTextContent('sample data, not verified vacancies')
    expect(screen.getByLabelText('24 open roles at Infosys')).toHaveAttribute('value', '24')
    expect(document.querySelectorAll('.company-logo-mark')).toHaveLength(3)
    expect(document.querySelectorAll('.company-logo-image')).toHaveLength(3)
    expect(document.querySelector('.company-logo-image[src="/company-logos/infosys.svg"]')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Browse roles' })).toHaveLength(3)

    fireEvent.change(screen.getByLabelText('Search companies'), { target: { value: 'Mumbai' } })
    expect(screen.getByRole('heading', { name: 'HDFC Bank' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Infosys' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Industry'), { target: { value: 'Banking' } })
    expect(screen.getByText('1 of 3 companies')).toBeInTheDocument()
  })

  it('paginates a 500-company directory without rendering the full catalogue at once', async () => {
    const companyData = Array.from({ length: 500 }, (_, index) => ({
      company_id: index + 1,
      company_name: `Company ${String(index + 1).padStart(3, '0')}`,
      industry: 'Software',
      website: `https://company${index + 1}.example`,
      open_roles: 2,
    }))
    vi.stubGlobal('fetch', vi.fn(async (url) => ({
      ok: true,
      json: async () => String(url) === '/api/companies' ? companyData : String(url) === '/api/stats' ? {} : [],
    })))
    render(<App />)
    fireEvent.click(screen.getByRole('button', { name: /companies/i }))

    expect(await screen.findByText('500 of 500 companies')).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Browse roles' })).toHaveLength(24)
    expect(screen.getByText('Page 1 of 21')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(screen.getByText('Page 2 of 21')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Company 025' })).toBeInTheDocument()
  })

  it('opens the admin dashboard and shows catalogue and user-role data', async () => {
    localStorage.setItem('jobPortalSession', JSON.stringify({
      token: 'admin-token',
      refreshToken: null,
      user: { userId: 11, roleName: 'ADMIN', fullName: 'Portal Admin' },
    }))
    const fetchMock = vi.fn(async (url) => {
      const path = String(url)
      const data = path === '/api/admin/overview'
        ? { stats: { companies: 500, jobs: 1000, users: 20 }, roles: [{ role_name: 'CANDIDATE', count: 10 }] }
        : path === '/api/admin/users'
          ? [{ user_id: 1, full_name: 'Asha Kumar', email: 'candidate1@example.com', role_name: 'CANDIDATE' }]
          : path === '/api/subscriptions'
            ? { plans: [], assignments: [] }
            : path === '/api/stats' ? {} : []
      return { ok: true, json: async () => data }
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    fireEvent.click(await screen.findByRole('button', { name: 'Admin', exact: true }))
    expect(await screen.findByRole('heading', { name: 'Admin overview' })).toBeInTheDocument()
    expect(screen.getByText('500')).toBeInTheDocument()
    expect(screen.getByText('1000')).toBeInTheDocument()
    expect(screen.getByText('candidate1@example.com')).toBeInTheDocument()
  })
})
