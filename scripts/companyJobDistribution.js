export function distributeCompanyJobs(companyIds, jobCount, weights) {
  if (!Array.isArray(companyIds) || companyIds.length === 0) throw new Error('At least one company is required')
  if (!Number.isInteger(jobCount) || jobCount < 0) throw new Error('Job count must be a non-negative integer')

  const companyWeights = companyIds.map((_, index) => Number(weights[index] || 0))
  const weightTotal = companyWeights.reduce((total, weight) => total + weight, 0)
  if (!weightTotal || companyWeights.some((weight) => !Number.isFinite(weight) || weight < 0)) {
    throw new Error('Company weights must include at least one positive value')
  }

  const allocation = companyIds.map((companyId, index) => {
    const exact = (jobCount * companyWeights[index]) / weightTotal
    const wholeJobs = Math.floor(exact)
    return { companyId, index, count: wholeJobs, remainder: exact - wholeJobs }
  })
  let remaining = jobCount - allocation.reduce((total, company) => total + company.count, 0)
  const remainderOrder = [...allocation].sort((left, right) => right.remainder - left.remainder || left.index - right.index)
  for (let index = 0; remaining > 0; index += 1, remaining -= 1) remainderOrder[index].count += 1

  return allocation.flatMap(({ companyId, count }) => Array.from({ length: count }, () => companyId))
}
