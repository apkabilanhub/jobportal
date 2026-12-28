import { describe, expect, it } from 'vitest'
import { extractKnownSkills, extractResumeSuggestions } from '../resumeSuggestions.js'
import { validateHistoryRecord } from '../profileHistory.js'

describe('resume suggestions', () => {
  it('extracts reviewable records without inventing employment dates', () => {
    const suggestions = extractResumeSuggestions(`EDUCATION
BSc Computer Science | Example University | 2021
EXPERIENCE
Data Analyst | Example Employer | 2021 – 2024
CERTIFICATIONS
Cloud Practitioner
SKILLS
Python`)
    expect(suggestions.education[0]).toEqual({ qualification: 'BSc Computer Science', institution: 'Example University', completionYear: 2021 })
    expect(suggestions.experience[0]).toMatchObject({ jobTitle: 'Data Analyst', organisation: 'Example Employer', startDate: '', dateHint: '2021 – 2024' })
    expect(suggestions.certifications).toEqual([{ name: 'Cloud Practitioner', completionDate: '' }])
  })
  it('distinguishes overlapping skill names', () => {
    expect(extractKnownSkills('JavaScript, Node.js and C++', ['Java', 'JavaScript', 'Node.js', 'C++'])).toEqual(['JavaScript', 'Node.js', 'C++'])
  })
  it('requires an actual start date before saving employment', () => {
    expect(validateHistoryRecord('experience', { jobTitle: 'Analyst', organisation: 'Example', startDate: '' })).toBeNull()
    expect(validateHistoryRecord('experience', { jobTitle: 'Analyst', organisation: 'Example', startDate: '2021-01-01', current: true })).toMatchObject({ endDate: null, current: true })
  })
})
