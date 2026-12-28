const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function validateJobFeed(feed) {
  const source = String(feed?.source || '').trim()
  if (!source || source.length > 80 || !Array.isArray(feed?.listings)) throw new Error('Provide a source and listings array')
  const ids = new Set()
  const listings = feed.listings.map((item, index) => {
    const text = (field, limit, required = false) => {
      const value = String(item[field] ?? '').trim()
      if ((required && !value) || value.length > limit) throw new Error(`Listing ${index + 1} has an invalid ${field}`)
      return value
    }
    const externalId = text('externalId', 150, true)
    if (ids.has(externalId.toLowerCase())) throw new Error(`Duplicate external ID ${externalId}`)
    ids.add(externalId.toLowerCase())
    const urls = ['sourceUrl', 'applyUrl'].map((field) => {
      const value = text(field, 2048, true)
      let url
      try { url = new URL(value) } catch { throw new Error(`Invalid ${field} for ${externalId}`) }
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error(`${field} must use HTTPS without credentials`)
      return value
    })
    const expiresOn = text('expiresOn', 10, true)
    const postedOn = text('postedOn', 10, true)
    if (!validDate(expiresOn) || !validDate(postedOn) || expiresOn < postedOn) throw new Error(`Invalid dates for ${externalId}`)
    const salaryMin = Number(item.salaryMin ?? 0)
    const salaryMax = Number(item.salaryMax ?? salaryMin)
    const experience = Number(item.experienceRequired ?? 0)
    if (![salaryMin, salaryMax, experience].every(Number.isFinite) || salaryMin < 0 || salaryMax < salaryMin || !Number.isInteger(experience) || experience < 0) {
      throw new Error(`Invalid salary or experience for ${externalId}`)
    }
    const currency = text('currency', 3).toUpperCase()
    if ((currency && !/^[A-Z]{3}$/.test(currency)) || ((salaryMin || salaryMax) && !currency)) {
      throw new Error(`Provide a three-letter currency for the salary in ${externalId}`)
    }
    const skills = Array.isArray(item.skills) ? [...new Set(item.skills.map((skill) => String(skill).trim()).filter(Boolean))] : []
    if (skills.length > 50 || skills.some((skill) => skill.length > 100)) throw new Error(`Invalid skills for ${externalId}`)
    return {
      externalId, companyName: text('companyName', 150, true), title: text('title', 150, true),
      location: text('location', 200, true), type: text('type', 50, true), description: text('description', 4000, true),
      sourceUrl: urls[0], applyUrl: urls[1], expiresOn, postedOn, salaryMin, salaryMax, currency, experience, skills,
    }
  })
  return { source, listings }
}
