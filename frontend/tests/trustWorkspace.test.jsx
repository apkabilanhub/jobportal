import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OperationsPanel, ReportJob, TrustWorkspace } from '../src/TrustWorkspace.jsx'

afterEach(cleanup)

describe('trust controls', () => {
  it('requires sign in before reporting a listing', () => {
    const onSignIn = vi.fn()
    render(<ReportJob jobId={3} signedIn={false} onSignIn={onSignIn} />)
    fireEvent.click(screen.getByRole('button', { name: 'Sign in to report this listing' }))
    expect(onSignIn).toHaveBeenCalledOnce()
  })
  it('submits a reason and details for review', async () => {
    const api = vi.fn().mockResolvedValue({ message: 'Report submitted for review' })
    render(<ReportJob jobId={3} signedIn api={api} />)
    fireEvent.click(screen.getByRole('button', { name: 'Report this listing' }))
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'MISLEADING' } })
    fireEvent.change(screen.getByLabelText('What did you notice?'), { target: { value: 'Incorrect location details' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }))
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/jobs/3/report', {
      method: 'POST', body: JSON.stringify({ reason: 'MISLEADING', details: 'Incorrect location details' }),
    }))
    expect(await screen.findByText('Report submitted for review')).toBeTruthy()
  })
  it('records verification evidence and displays service metrics', async () => {
    const api = vi.fn(async (path, options) => {
      if (options) return { message: 'Company verification updated' }
      if (path === '/api/admin/trust') return { companies: [], sources: [], reports: [] }
      return { uptimeSeconds: 50, memoryBytes: 1048576, routes: [{ route: 'GET /api/jobs', requests: 2, errors: 0, p95Ms: 3 }] }
    })
    render(<><TrustWorkspace api={api} companies={[{ company_id: 7, company_name: 'Example' }]} /><OperationsPanel api={api} /></>)
    fireEvent.change(screen.getByLabelText('Company'), { target: { value: '7' } })
    fireEvent.change(screen.getByLabelText('Evidence reference'), { target: { value: 'Ticket 12345' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save verification' }))
    await waitFor(() => expect(api).toHaveBeenCalledWith('/api/admin/trust/companies/7', {
      method: 'PUT', body: JSON.stringify({ verified: true, evidence: 'Ticket 12345' }),
    }))
    expect(await screen.findByText('GET /api/jobs')).toBeTruthy()
  })
})
