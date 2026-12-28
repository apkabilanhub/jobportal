import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SpringPortal } from '../src/SpringPortal.jsx'

const mocks = vi.hoisted(() => ({ request: vi.fn(), download: vi.fn(), refresh: vi.fn() }))
vi.mock('../src/api/client.ts', () => ({ platformRequest: mocks.request, platformDownload: mocks.download, talentraApi: { refresh: mocks.refresh } }))

afterEach(() => { cleanup(); sessionStorage.clear(); vi.resetAllMocks() })

function setRole(role) {
  sessionStorage.setItem('talentra-spring-session', JSON.stringify({ accessToken: 'test', user: { role } }))
  mocks.request.mockImplementation(async (path) => {
    if (path.startsWith('/jobs?')) return { content: [{ id: 'job', title: 'Analyst', company: { name: 'Example' }, country: 'India' }], totalPages: 1 }
    if (path === '/candidates/me/profile') return { skills: [], educations: [], experiences: [], certifications: [], projects: [] }
    if (path === '/recruiters/pipeline' || path === '/admin/overview') return {}
    if (path.startsWith('/recruiters/candidates?')) return { content: [] }
    return []
  })
}

describe('Spring portal workspaces', () => {
  it('refreshes an expired session and retries the request', async () => {
    sessionStorage.setItem('talentra-spring-session', JSON.stringify({ accessToken: 'expired', refreshToken: 'refresh', user: { role: 'CANDIDATE' } }))
    const next = { accessToken: 'fresh', refreshToken: 'rotated', user: { role: 'CANDIDATE' } }
    mocks.refresh.mockResolvedValue(next)
    mocks.request.mockImplementation(async (_path, _init, token) => {
      if (token === 'expired') throw Object.assign(new Error('Expired'), { status: 401 })
      return { content: [{ id: 'job', title: 'Analyst', company: { name: 'Example' } }], totalPages: 1 }
    })
    render(<SpringPortal />)
    expect(await screen.findByText('Analyst')).toBeTruthy()
    expect(mocks.refresh).toHaveBeenCalledOnce()
    expect(JSON.parse(sessionStorage.getItem('talentra-spring-session'))).toEqual(next)
  })
  it('returns to sign in when the refresh token has expired', async () => {
    sessionStorage.setItem('talentra-spring-session', JSON.stringify({ accessToken: 'expired', refreshToken: 'expired-refresh', user: { role: 'CANDIDATE' } }))
    mocks.request.mockRejectedValue(Object.assign(new Error('Expired'), { status: 401 }))
    mocks.refresh.mockRejectedValue(Object.assign(new Error('Expired refresh'), { status: 401 }))
    render(<SpringPortal />)
    expect(await screen.findByText('Your session expired. Sign in again to continue.')).toBeTruthy()
    expect(await screen.findByLabelText('Email')).toBeTruthy()
    expect(sessionStorage.getItem('talentra-spring-session')).toBeNull()
  })
  it('shows candidate job details and profile editing', async () => {
    setRole('CANDIDATE'); render(<SpringPortal />)
    fireEvent.click(await screen.findByText('View role'))
    expect(await screen.findByText('Apply for role')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Profile' }))
    expect(await screen.findByText('Education and experience')).toBeTruthy()
  })
  it('saves a candidate job from the Spring workspace', async () => {
    setRole('CANDIDATE'); render(<SpringPortal />)
    fireEvent.click(await screen.findByText('View role'))
    fireEvent.click(screen.getByRole('button', { name: 'Save job' }))
    await waitFor(() => expect(mocks.request).toHaveBeenCalledWith('/candidates/me/saved-jobs/job',
      { method: 'PUT', body: JSON.stringify({ saved: true }) }, 'test'))
  })
  it('opens recruiter conversations and shortlists an application', async () => {
    setRole('RECRUITER')
    mocks.request.mockImplementation(async (path) => {
      if (path.startsWith('/jobs?')) return { content: [], totalPages: 0 }
      if (path === '/applications') return [{ id: 'application', candidate: { fullName: 'Candidate' }, job: { title: 'Analyst' }, status: 'SUBMITTED' }]
      if (path.startsWith('/recruiters/candidates?')) return { content: [] }
      if (path === '/recruiters/pipeline') return {}
      if (path === '/applications/application/messages') return [{ id: 'message', senderName: 'Candidate', messageText: 'Hello' }]
      return []
    })
    render(<SpringPortal />)
    fireEvent.click(screen.getByRole('button', { name: 'Recruitment' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Shortlist' }))
    await waitFor(() => expect(mocks.request).toHaveBeenCalledWith('/recruiters/shortlist/application',
      { method: 'PUT', body: JSON.stringify({ saved: true }) }, 'test'))
    fireEvent.click(screen.getByRole('button', { name: 'Application messages' }))
    expect(await screen.findByText('Hello')).toBeTruthy()
  })
  it.each([['RECRUITER', 'Recruitment', 'Hiring pipeline'], ['ADMIN', 'Admin', 'Platform overview']])(
    'opens the %s workspace', async (role, tab, heading) => {
      setRole(role); render(<SpringPortal />)
      fireEvent.click(screen.getByRole('button', { name: tab }))
      expect(await screen.findByText(heading)).toBeTruthy()
      await waitFor(() => expect(mocks.request).toHaveBeenCalled())
    },
  )
})
