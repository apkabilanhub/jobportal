import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CareerRoadmap } from '../src/PortalFeatures.jsx'
import { buildRoadmap } from '../portalFeatures.js'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

beforeEach(() => localStorage.clear())

const targetJob = {
  job_id: 27,
  job_title: 'Data Analyst',
  company_name: 'Infosys',
  city: 'Bengaluru',
  job_type: 'Hybrid',
}

describe('career roadmap experience', () => {
  it('shows a role-based skill summary and saves step progress', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [targetJob] }))
    const api = vi.fn().mockResolvedValue(buildRoadmap({ job_title: 'Data Analyst', open_role_count: 3 }, ['SQL', 'Python'], ['SQL']))
    const onExploreRole = vi.fn()
    render(<CareerRoadmap api={api} candidateId={4} onExploreRole={onExploreRole} />)

    fireEvent.change(await screen.findByLabelText('Target job'), { target: { value: 'Data Analyst' } })
    expect(screen.queryByText('Infosys')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Build my roadmap' }))

    expect(await screen.findByRole('heading', { name: 'Data Analyst' })).toBeInTheDocument()
    expect(screen.queryByText('Infosys')).not.toBeInTheDocument()
    expect(screen.getByText('50%')).toBeInTheDocument()
    expect(api).toHaveBeenCalledWith('/api/career-roadmap?role=Data%20Analyst')
    expect(screen.getByRole('heading', { name: 'Skills you already have' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Skills to build' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Build the missing skills' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('checkbox', { name: /Practice Python/ }))
    await waitFor(() => expect(localStorage.getItem('talentra-roadmap-4-data analyst')).toContain('1'))
    expect(screen.getByRole('progressbar', { name: 'Roadmap completion' })).toHaveAttribute('value', '1')
    fireEvent.click(screen.getByRole('button', { name: 'See jobs for this role' }))
    expect(onExploreRole).toHaveBeenCalledWith('Data Analyst')
  })

  it('shows a useful empty state when no open roles are available', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }))
    render(<CareerRoadmap api={vi.fn()} candidateId={4} />)
    expect(await screen.findByRole('heading', { name: 'No target roles available right now' })).toBeInTheDocument()
    expect(screen.getByLabelText('Target job')).toBeDisabled()
  })
})
