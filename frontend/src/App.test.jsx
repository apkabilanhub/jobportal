import '@testing-library/jest-dom/vitest'
import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    if (String(url).includes('/api/stats')) {
      return { json: async () => ({ openJobs: 6, applications: 6, candidates: 3, companies: 3 }) }
    }
    if (String(url).includes('/api/gigs')) {
      return { json: async () => [] }
    }
    if (String(url).includes('/api/companies')) {
      return { json: async () => [] }
    }
    return { json: async () => [] }
  }))
})

describe('Job Portal', () => {
  it('renders the job search and sign-in controls', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: /work that matches your ambition/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument()
    expect(screen.getByRole('search')).toBeInTheDocument()
  })
})
