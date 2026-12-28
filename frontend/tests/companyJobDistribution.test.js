import { describe, expect, it } from 'vitest'
import { distributeCompanyJobs } from '../../scripts/companyJobDistribution.js'
import { companyProfiles } from '../../scripts/companyProfiles.js'

describe('500-company demo job distribution', () => {
  it('gives all 500 real-company profiles exactly two open sample roles', () => {
    const companies = companyProfiles.map((profile, index) => index + 1)
    const assignments = distributeCompanyJobs(companies, 1000, Array(500).fill(1))
    const counts = companies.map((companyId) => assignments.filter((assignedId) => assignedId === companyId).length)

    expect(companyProfiles).toHaveLength(500)
    expect(assignments).toHaveLength(1000)
    expect(counts).toEqual(Array(500).fill(2))
  })

  it('uses largest remainders so smaller datasets still match the requested total', () => {
    expect(distributeCompanyJobs(['A', 'B', 'C'], 11, [1, 2, 3])).toEqual([
      'A', 'A', 'B', 'B', 'B', 'B', 'C', 'C', 'C', 'C', 'C',
    ])
  })
})
