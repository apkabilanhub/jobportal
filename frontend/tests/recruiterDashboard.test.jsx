import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { RecruiterDashboard } from '../src/PortalFeatures.jsx'

afterEach(cleanup)

describe('recruiter dashboard', () => {
  it('shows assigned-role and pipeline totals and opens the application pipeline', async () => {
    const onPipeline = vi.fn()
    const api = vi.fn(async () => ({
      jobs: [
        { job_id: 11, job_title: 'Cloud Engineer', availability_status: 'OPEN', company_name: 'Infosys', applications: 3 },
        { job_id: 12, job_title: 'Data Analyst', availability_status: 'CLOSED', company_name: 'HCLTech', applications: 1 },
      ],
      statuses: [{ status: 'APPLIED', count: 2 }, { status: 'INTERVIEW', count: 2 }],
    }))
    render(<RecruiterDashboard api={api} onPipeline={onPipeline} />)

    expect(await screen.findByRole('heading', { name: 'Recruiter dashboard' })).toBeInTheDocument()
    expect(screen.getByText('1', { selector: '.feature-panel strong' })).toBeInTheDocument()
    expect(screen.getByText('4', { selector: '.feature-panel strong' })).toBeInTheDocument()
    expect(screen.getByText('Cloud Engineer · Infosys')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Open application pipeline' }))
    expect(onPipeline).toHaveBeenCalledOnce()
  })

  it('shows the recruiter inbox and opens the selected role', async () => {
    const onPipeline = vi.fn()
    const api = vi.fn(async () => ({ jobs: [], statuses: [] }))
    render(<RecruiterDashboard api={api} onPipeline={onPipeline} applications={[
      { application_id: 4, job_id: 7, first_name: 'Maya', last_name: 'Raman',
        job_title: 'Analyst', company_name: 'Example', status: 'APPLIED', demo_routed: 1 },
    ]} />)
    expect(await screen.findByText('Maya Raman')).toBeInTheDocument()
    expect(screen.getByText('Demo inbox')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'View applications' }))
    expect(onPipeline).toHaveBeenCalledWith(7)
  })

  it('shows company hiring totals in the employer workspace', async () => {
    const api = vi.fn(async () => ({
      jobs: [{ job_id: 11, job_title: 'Analyst', availability_status: 'OPEN', company_name: 'Example', applications: 3 }],
      statuses: [{ status: 'APPLIED', count: 3 }],
    }))
    render(<RecruiterDashboard api={api} employer onPipeline={vi.fn()} />)
    expect(await screen.findByRole('heading', { name: 'Organisation hiring overview' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Example' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Recent applicants' })).not.toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('/api/employer/dashboard')
  })
})
