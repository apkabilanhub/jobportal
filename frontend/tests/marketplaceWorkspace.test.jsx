import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConversationWorkspace, JobAlertWorkspace, ProfileSkillsEditor, RecruiterShortlist } from '../src/MarketplaceWorkspace.jsx'
import { jobRelevance, orderJobResults } from '../portalFeatures.js'

afterEach(cleanup)

describe('marketplace workspaces', () => {
  it('opens and sends an application conversation', async () => {
    const api = vi.fn(async (path, options) => {
      if (path === '/api/conversations') return [{ application_id: 4, job_title: 'Analyst', company_name: 'Example' }]
      if (options?.method === 'POST') return { message: 'Message sent' }
      return options ? [] : [{ message_id: 1, sender_name: 'Recruiter', message_text: 'Hello', created_at: '2026-01-01T12:00:00Z' }]
    })
    render(<ConversationWorkspace api={api} role="CANDIDATE" initialId={4} />)
    expect(await screen.findByText('Hello')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Your message'), { target: { value: 'Thank you' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send message' }))
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/conversations/4', {
      method: 'POST', body: JSON.stringify({ message: 'Thank you' }),
    }))
  })

  it('saves a job alert and reloads the list', async () => {
    const api = vi.fn(async (_path, options) => options ? { message: 'Job alert saved' } : { alerts: [], matches: [] })
    render(<JobAlertWorkspace api={api} initialKeyword="Python" />)
    fireEvent.click(screen.getByRole('button', { name: 'Save alert' }))
    expect(await screen.findByText('Job alert saved')).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('/api/job-alerts', { method: 'POST', body: JSON.stringify({ keyword: 'Python', location: '' }) })
  })

  it('requires candidates to review suggested skills before saving', async () => {
    const api = vi.fn(async (_path, options) => options ? { message: 'Profile skills saved' } : { skills: ['SQL'], suggested: ['Python'] })
    render(<ProfileSkillsEditor api={api} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add Python' }))
    expect(screen.getByLabelText('Skills, separated by commas')).toHaveValue('SQL, Python')
    fireEvent.click(screen.getByRole('button', { name: 'Save skills' }))
    expect(await screen.findByText('Profile skills saved')).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('/api/profile/skills', { method: 'PUT', body: JSON.stringify({ skills: ['SQL', 'Python'] }) })
  })

  it('adds and compares a shortlisted application', async () => {
    const api = vi.fn(async (_path, options) => options ? { message: 'Added' } : [])
    render(<RecruiterShortlist api={api} applications={[{ application_id: 2, first_name: 'Asha', last_name: 'Kumar', job_title: 'Analyst' }]} onMessage={vi.fn()} />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add to shortlist' }))
    await screen.findByRole('button', { name: 'Remove from shortlist' })
    fireEvent.click(screen.getByRole('button', { name: 'Compare shortlist (1)' }))
    expect(screen.getByRole('heading', { name: 'Asha Kumar' })).toBeInTheDocument()
  })
})

describe('job relevance', () => {
  it('ranks title matches above company-only matches with stable tie breaking', () => {
    const jobs = [
      { job_id: 3, job_title: 'Designer', company_name: 'Python Labs' },
      { job_id: 1, job_title: 'Python Engineer', skills: 'Python' },
    ]
    expect(jobRelevance(jobs[1], 'Python')).toBeGreaterThan(jobRelevance(jobs[0], 'Python'))
    expect(orderJobResults(jobs, 'relevance', 'Python').map((job) => job.job_id)).toEqual([1, 3])
  })
})
