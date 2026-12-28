import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminAccounts } from '../src/AdminAccounts.jsx'
import { ConsultantWorkspace } from '../src/ConsultantWorkspace.jsx'
import { RecruiterDashboard } from '../src/PortalFeatures.jsx'

afterEach(cleanup)

describe('dashboard tools', () => {
  it('filters assigned jobs and opens the selected job pipeline for employers', async () => {
    const onPipeline = vi.fn()
    const api = vi.fn(async () => ({
      jobs: [
        { job_id: 1, job_title: 'Cloud Engineer', company_name: 'A', availability_status: 'OPEN', applications: 2 },
        { job_id: 2, job_title: 'Analyst', company_name: 'B', availability_status: 'CLOSED', applications: 1 },
      ],
      statuses: [{ status: 'OFFERED', count: 1 }, { status: 'INTERVIEW', count: 2 }],
    }))
    render(<RecruiterDashboard api={api} employer onPipeline={onPipeline} />)
    expect(await screen.findByRole('heading', { name: 'Employer dashboard' })).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('/api/employer/dashboard')
    fireEvent.change(screen.getByLabelText('Availability'), { target: { value: 'OPEN' } })
    expect(screen.queryByText(/Analyst · B/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'View applications' }))
    expect(onPipeline).toHaveBeenCalledWith(1)
    fireEvent.change(screen.getByLabelText('Search jobs'), { target: { value: 'missing' } })
    expect(screen.getByText('No assigned jobs match these filters.')).toBeInTheDocument()
  })

  it('requires a separate review before changing another account role', () => {
    const update = vi.fn(async () => true)
    render(<AdminAccounts currentUserId={1} onUpdate={update} users={[
      { user_id: 1, full_name: 'Admin', email: 'admin@example.org', role_name: 'ADMIN' },
      { user_id: 2, full_name: 'Alex', email: 'alex@example.org', role_name: 'CANDIDATE' },
    ]} />)
    expect(screen.getByLabelText('Role for Admin')).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Role for Alex'), { target: { value: 'RECRUITER' } })
    expect(update).not.toHaveBeenCalled()
    const row = screen.getByRole('row', { name: /Alex/ })
    fireEvent.click(within(row).getByRole('button', { name: 'Review change' }))
    fireEvent.click(within(row).getByRole('button', { name: 'Confirm role' }))
    expect(update).toHaveBeenCalledWith(2, 'RECRUITER')
    fireEvent.change(screen.getByLabelText('Search accounts'), { target: { value: 'nobody' } })
    expect(screen.getByText('No accounts match these filters.')).toBeInTheDocument()
  })

  it('filters sourcing candidates and excludes existing shortlists', () => {
    const shortlist = vi.fn(async () => true)
    render(<ConsultantWorkspace onShortlist={shortlist} requests={[
      { sourcing_id: 3, job_title: 'Engineer', company_name: 'A', request_status: 'PENDING', shortlisted_ids: '1' },
    ]} candidates={[
      { candidate_id: 1, first_name: 'Already', last_name: 'Saved' },
      { candidate_id: 2, first_name: 'Alex', last_name: 'Rao', skills: 'Cloud' },
    ]} />)
    expect(screen.getByText(/1 shortlisted/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Find a candidate'), { target: { value: 'Cloud' } })
    expect(screen.queryByRole('option', { name: /Already Saved/ })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Candidate', { exact: true }), { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Shortlist candidate' }))
    expect(shortlist).toHaveBeenCalledWith(3, 2)
  })
})
