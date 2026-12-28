import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CandidateDashboard } from '../src/CandidateDashboard.jsx'

afterEach(cleanup)

const baseProps = {
  candidateName: 'Priya Raman',
  profile: {
    city: 'Chennai',
    current_job_title: 'Product Designer',
    highest_qualification: 'B.Des',
    total_experience: 4,
  },
  resumeData: { profile: {}, resumes: [] },
  applications: [
    { application_id: 18, job_title: 'Senior Designer', company_name: 'HCLTech', status: 'INTERVIEW', application_date: '2026-05-04' },
    { application_id: 17, job_title: 'Product Designer', company_name: 'Wipro', status: 'APPLIED', application_date: '2026-05-01' },
  ],
  savedJobs: [{ job_id: 12, job_title: 'Design Lead', company_name: 'Infosys', city: 'Remote' }],
  matches: [{ job_id: 24, job_title: 'UX Lead', final_score: 87 }],
  loading: false,
  onNavigate: vi.fn(),
  onOpenJob: vi.fn(),
  onRemoveSaved: vi.fn(),
}

describe('candidate dashboard', () => {
  it('shows a personalized overview and calculates profile completion from available fields', () => {
    render(<CandidateDashboard {...baseProps} />)
    expect(screen.getByRole('heading', { name: 'Welcome back, Priya.' })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Profile completion' })).toHaveAttribute('value', '80')
    expect(screen.getByRole('heading', { name: 'Recent applications' })).toBeInTheDocument()
    expect(screen.getByText('Senior Designer')).toBeInTheDocument()
    expect(screen.getByText('87% match')).toBeInTheDocument()
  })

  it('opens and removes saved jobs using the existing job actions', () => {
    render(<CandidateDashboard {...baseProps} />)
    fireEvent.click(screen.getByRole('button', { name: 'Open Design Lead at Infosys in Remote' }))
    expect(baseProps.onOpenJob).toHaveBeenCalledWith(baseProps.savedJobs[0])
    fireEvent.click(screen.getByRole('button', { name: 'Remove Design Lead from saved jobs' }))
    expect(baseProps.onRemoveSaved).toHaveBeenCalledWith(12)
  })

  it('shows loading state while candidate workspace data is being refreshed', () => {
    render(<CandidateDashboard {...baseProps} loading />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading your dashboard')
  })

  it('shows only upcoming scheduled interviews that have not been declined', () => {
    render(<CandidateDashboard {...baseProps} interviews={[
      { id: 1, job_title: 'Upcoming role', company_name: 'A', interview_status: 'SCHEDULED', scheduled_at: '2099-01-01T10:00:00Z' },
      { id: 2, job_title: 'Declined role', interview_status: 'SCHEDULED', response_status: 'DECLINED', scheduled_at: '2099-01-02T10:00:00Z' },
      { id: 3, job_title: 'Past role', interview_status: 'SCHEDULED', scheduled_at: '2000-01-01T10:00:00Z' },
    ]} />)
    expect(screen.getByText('Upcoming role')).toBeInTheDocument()
    expect(screen.queryByText('Declined role')).not.toBeInTheDocument()
    expect(screen.queryByText('Past role')).not.toBeInTheDocument()
  })
})
