import { describe, expect, it } from 'vitest'
import { scoreMatches } from '../marketplaceFeatures.js'

describe('personalized match scoring', () => {
  it('ranks by selected factors and includes activity when enabled', () => {
    const matches = [
      { job_id: 1, job_title: 'Data Analyst', skill_match_score: 90 },
      { job_id: 2, job_title: 'Cloud Engineer', skill_match_score: 20 },
    ]
    const ranked = scoreMatches(matches, { skills: 1, experience: 0, education: 0, location: 0, salary: 0, activity: 4 }, ['Cloud Engineer'])
    expect(ranked.map((match) => match.job_id)).toEqual([2, 1])
    expect(ranked[0]).toMatchObject({ activity_score: 100, final_score: 84, candidate_rank: 1 })
  })
})
