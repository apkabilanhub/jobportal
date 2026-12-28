import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../src/App.jsx'

vi.mock('socket.io-client', () => ({ io: () => ({ on: vi.fn(), disconnect: vi.fn() }) }))

const emptyHistory = {
  records: { education: [], experience: [], certifications: [] },
  suggestions: { education: [], experience: [], certifications: [] },
}

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const path = String(url)
    const data = path === '/api/stats' ? {}
      : path === '/api/wallet' ? { balance: 125, ledger: [] }
        : path === '/api/subscriptions' ? { plans: [], assignments: [] }
          : path === '/api/resume' ? { profile: {}, resumes: [] }
            : path === '/api/profile' || path === '/api/recruitment/analytics' ? {}
              : path === '/api/profile/history' ? emptyHistory
                : path === '/api/profile/skills' ? { skills: [], suggested: [] }
                  : path === '/api/match-preferences' ? { skills: 50 }
                    : path === '/api/job-alerts' ? { alerts: [], matches: [] }
                      : path === '/api/admin/overview' ? { stats: {}, roles: [] }
                        : ['/api/recruiter/dashboard', '/api/employer/dashboard'].includes(path) ? { jobs: [], statuses: [] }
                          : []
    return { ok: true, json: async () => data }
  }))
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  window.history.replaceState(null, '', '/')
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function renderRole(role) {
  localStorage.setItem('jobPortalSession', JSON.stringify({
    token: 'test', user: { userId: 1, candidateId: 1, roleName: role, fullName: 'Demo User' },
  }))
  render(<App />)
}

async function visitButton(button, heading) {
  fireEvent.click(await screen.findByRole('button', { name: button, exact: true }))
  expect(await screen.findByRole('heading', { name: heading, level: 1 })).toBeTruthy()
}

async function visitAccountPage(button, heading) {
  fireEvent.click(screen.getByRole('button', { name: 'Account menu for Demo User' }))
  await visitButton(button, heading)
}

describe('Role navigation', () => {
  it('dismisses header panels when switching, clicking outside, or pressing Escape', () => {
    renderRole('CANDIDATE')
    const notifications = screen.getByRole('button', { name: 'Notifications' })
    const account = screen.getByRole('button', { name: 'Account menu for Demo User' })
    const notificationPanel = document.getElementById('notification-center')
    const accountPanel = document.getElementById('account-menu')

    fireEvent.click(notifications)
    expect(notificationPanel.hidden).toBe(false)
    expect(accountPanel.hidden).toBe(true)
    fireEvent.click(account)
    expect(notificationPanel.hidden).toBe(true)
    expect(accountPanel.hidden).toBe(false)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(accountPanel.hidden).toBe(true)
    expect(document.activeElement).toBe(account)
    fireEvent.click(notifications)
    fireEvent.pointerDown(document.body)
    expect(notificationPanel.hidden).toBe(true)
  })

  it('opens candidate pages and account tools', async () => {
    renderRole('CANDIDATE')
    await visitButton('Dashboard', /Welcome back, Demo/)
    await visitButton('Applications', 'Applications')
    await visitButton('Career roadmap', 'Make your next move clear')
    await visitButton('Saved', 'Saved jobs')
    await visitAccountPage('Profile', 'Profile')
    await visitAccountPage('Resume', 'Resume')
    await visitAccountPage('Job alerts', 'Job alerts')
    await visitAccountPage('Interviews', 'Interviews')
    await visitAccountPage('Messages', 'Messages')
    await visitAccountPage('Wallet', 'Wallet')
    expect(screen.getByText('₹125.00')).toBeTruthy()
    await visitAccountPage('Subscriptions', 'Subscriptions')
  })

  it.each([
    ['RECRUITER', 'Recruiter dashboard'],
    ['EMPLOYER', 'Employer dashboard'],
  ])('opens %s dashboard and recruitment pages', async (role, heading) => {
    renderRole(role)
    await visitButton(heading, heading)
    await visitButton('Pipeline', 'Application pipeline')
    await visitButton('Post job', 'Post a job')
    await visitAccountPage('Messages', 'Messages')
    await visitAccountPage('Wallet', 'Wallet')
    await waitFor(() => expect(screen.getByText('₹125.00')).toBeTruthy())
    await visitAccountPage('Subscriptions', 'Subscriptions')
  })

  it('opens administration pages', async () => {
    renderRole('ADMIN')
    await visitButton('Admin', 'Admin overview')
    await visitButton('Pipeline', 'Application pipeline')
    await visitButton('Post job', 'Post a job')
    await visitAccountPage('Wallet', 'Wallet')
  })

  it('opens consultant sourcing', async () => {
    renderRole('CONSULTANT')
    await visitButton('Sourcing', 'Sourcing requests')
    await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/consultant/sourcing', expect.anything()))
    expect(fetch).not.toHaveBeenCalledWith('/api/applications', expect.anything())
  })

  it('keeps candidate data available when an independent widget fails and retries it', async () => {
    const originalFetch = fetch
    let walletAvailable = false
    vi.stubGlobal('fetch', vi.fn(async (url, options) => {
      if (url === '/api/wallet' && !walletAvailable) return { ok: false, status: 503, json: async () => ({ error: 'Unavailable' }) }
      if (url === '/api/profile') return { ok: true, json: async () => ({ city: 'Chennai' }) }
      return originalFetch(url, options)
    }))
    renderRole('CANDIDATE')
    await visitButton('Dashboard', /Welcome back, Demo/)
    expect((await screen.findByRole('alert')).textContent).toContain('Wallet')
    expect(screen.getByText('20%', { selector: '.completion-value' })).toBeTruthy()
    walletAvailable = true
    fireEvent.click(screen.getByRole('button', { name: 'Retry workspace' }))
    await waitFor(() => expect(screen.queryByText('Some workspace information could not be loaded.')).toBeNull())
  })

  it('reviews selected pipeline applications before sending a bulk update', async () => {
    const originalFetch = fetch
    const applications = [{ application_id: 9, job_id: 2, job_title: 'Engineer', company_name: 'A',
      first_name: 'Alex', last_name: 'Rao', status: 'APPLIED' }]
    const mockFetch = vi.fn(async (url, options) => {
      if (url === '/api/applications') return { ok: true, json: async () => applications }
      if (url === '/api/recruiter/applications/bulk-status') return { ok: true, json: async () => ({ message: 'Updated' }) }
      return originalFetch(url, options)
    })
    vi.stubGlobal('fetch', mockFetch)
    renderRole('RECRUITER')
    await visitButton('Pipeline', 'Application pipeline')
    fireEvent.click(await screen.findByRole('checkbox', { name: /Select application 9/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Review rejection' }))
    expect(mockFetch).not.toHaveBeenCalledWith('/api/recruiter/applications/bulk-status', expect.anything())
    fireEvent.click(screen.getByRole('button', { name: 'Confirm update' }))
    await waitFor(() => expect(mockFetch).toHaveBeenCalledWith('/api/recruiter/applications/bulk-status',
      expect.objectContaining({ body: JSON.stringify({ applicationIds: [9], status: 'REJECTED' }) })))
  })

  it('keeps profile drafts scoped to the signed-in account', async () => {
    localStorage.setItem('talentra-profile-draft-2', JSON.stringify({ city: 'Other city' }))
    localStorage.setItem('talentra-profile-draft-1', JSON.stringify({ city: 'Current city' }))
    renderRole('CANDIDATE')
    await visitAccountPage('Profile', 'Profile')
    expect(screen.getByLabelText('City').value).toBe('Current city')
    fireEvent.input(screen.getByLabelText('City'), { target: { value: 'Updated city' } })
    expect(JSON.parse(localStorage.getItem('talentra-profile-draft-1')).city).toBe('Updated city')
    expect(JSON.parse(localStorage.getItem('talentra-profile-draft-2')).city).toBe('Other city')
  })

  it('leaves browser keyboard shortcuts untouched', () => {
    render(<App />)
    const event = new KeyboardEvent('keydown', { key: 't', ctrlKey: true, bubbles: true, cancelable: true })
    window.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(false)
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
