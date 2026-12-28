import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { ApplicationTracking } from '../src/PortalFeatures.jsx'
import { buildApplicationProgress, buildTimeline, buildRoadmap, orderCompanyDirectory, orderJobResults } from '../portalFeatures.js'

describe('application timeline', () => {
  it('includes the initial application and collapses duplicate status entries', () => {
    expect(buildTimeline({ application_date: 'day 1' }, [
      { new_status: 'APPLIED', changed_at: 'day 1' },
      { new_status: 'INTERVIEW', changed_at: 'day 2' },
      { new_status: 'INTERVIEW', changed_at: 'day 2' },
      { new_status: 'OFFERED', changed_at: 'day 3' },
    ])).toEqual([
      { status: 'APPLIED', at: 'day 1' },
      { status: 'INTERVIEW', at: 'day 2' },
      { status: 'OFFERED', at: 'day 3' },
    ])
  })
})

describe('application progress', () => {
  it('maps application events to the visible four-step journey', () => {
    const progress = buildApplicationProgress([
      { status: 'APPLIED' },
      { status: 'SHORTLISTED' },
      { status: 'INTERVIEW' },
    ])
    expect(progress.current).toBe('INTERVIEW')
    expect(progress.currentIndex).toBe(2)
    expect(progress.closed).toBe(false)
    expect(progress.stages.map((stage) => stage.label)).toEqual(['Submitted', 'Review', 'Interview', 'Decision'])
  })

  it('shows rejected and withdrawn applications as closed', () => {
    expect(buildApplicationProgress([{ status: 'REJECTED' }])).toMatchObject({ currentIndex: 3, closed: true })
    expect(buildApplicationProgress([{ status: 'WITHDRAWN' }])).toMatchObject({ currentIndex: 3, closed: true })
  })

  it('shows the active stage and expandable tracking history', () => {
    render(createElement(ApplicationTracking, { events: [
      { status: 'APPLIED', at: '2026-05-01T09:00:00Z' },
      { status: 'SHORTLISTED', at: '2026-05-02T10:00:00Z' },
    ] }))
    expect(screen.getAllByText('Shortlisted').length).toBeGreaterThan(0)
    expect(screen.getByRole('list', { name: 'Application progress' })
      .querySelector('[aria-current="step"]')?.textContent).toContain('Review')
    fireEvent.click(screen.getByText(/Tracking details/))
    expect(screen.getAllByText('Submitted').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Shortlisted').length).toBeGreaterThan(0)
  })
})

describe('job selection order', () => {
  const jobs = [
    { job_id: 2, company_name: 'Wipro', salary_min: 70000, salary_max: 90000 },
    { job_id: 4, company_name: 'Infosys', salary_min: 50000, salary_max: 120000 },
    { job_id: 3, company_name: 'HCLTech', salary_min: 40000, salary_max: 60000 },
  ]

  it('orders roles by salary or company without mutating search results', () => {
    expect(orderJobResults(jobs, 'salary-high').map((job) => job.job_id)).toEqual([4, 2, 3])
    expect(orderJobResults(jobs, 'salary-low').map((job) => job.job_id)).toEqual([3, 4, 2])
    expect(orderJobResults(jobs, 'company').map((job) => job.company_name)).toEqual(['HCLTech', 'Infosys', 'Wipro'])
    expect(jobs.map((job) => job.job_id)).toEqual([2, 4, 3])
  })
})

describe('company directory', () => {
  const companies = [
    { company_id: 1, company_name: 'Infosys', industry: 'Information Technology', city: 'Bengaluru', founded_year: 1981, open_roles: 24 },
    { company_id: 2, company_name: 'HCLTech', industry: 'Information Technology', city: 'Noida', founded_year: 1976, open_roles: 6 },
    { company_id: 3, company_name: 'HDFC Bank', industry: 'Banking', city: 'Mumbai', founded_year: 1994, open_roles: 12 },
  ]

  it('shows varied hiring volumes first and supports company, industry, and city search', () => {
    expect(orderCompanyDirectory(companies).map((company) => company.open_roles)).toEqual([24, 12, 6])
    expect(orderCompanyDirectory(companies, { query: 'noida' }).map((company) => company.company_name)).toEqual(['HCLTech'])
    expect(orderCompanyDirectory(companies, { industry: 'Banking' }).map((company) => company.company_name)).toEqual(['HDFC Bank'])
    expect(orderCompanyDirectory(companies, { sort: 'founded' }).map((company) => company.company_name)).toEqual(['HDFC Bank', 'Infosys', 'HCLTech'])
  })
})

describe('career roadmap', () => {
  it('compares skills without case sensitivity and creates steps for gaps', () => {
    const plan = buildRoadmap({ job_title: 'Analyst' }, ['SQL', 'Python'], ['sql'])
    expect(plan.matched).toEqual(['SQL'])
    expect(plan.missing).toEqual(['Python'])
    expect(plan.steps.some((step) => step.title === 'Practice Python')).toBe(true)
  })
  it('provides a plan when no skills are listed', () => {
    const plan = buildRoadmap({ job_title: 'Associate' }, [], [])
    expect(plan.missing).toEqual([])
    expect(plan.steps.length).toBeGreaterThan(0)
  })
})
