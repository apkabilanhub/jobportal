const degrees = /\b(bachelor|master|doctor|ph\.?d|b\.?sc|m\.?sc|b\.?tech|m\.?tech|b\.?e|m\.?e|mba|bba|diploma|degree)\b/i
const headings = {
  education: /^(education|academic background|education and training)\s*:?$/i,
  experience: /^(experience|work experience|professional experience|employment history|work history)\s*:?$/i,
  certifications: /^(certifications|certificates|licenses and certifications)\s*:?$/i,
}
const otherHeading = /^(skills|technical skills|projects|summary|professional summary|objective|languages|achievements|references|publications|interests|contact|profile)\s*:?$/i

export function extractResumeSuggestions(text) {
  const result = { education: [], experience: [], certifications: [] }
  let section = ''
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim().replace(/^[•●▪*-]\s*/, '')
    if (!line || line.length > 300) continue
    const heading = Object.entries(headings).find(([, pattern]) => pattern.test(line))
    if (heading) { section = heading[0]; continue }
    if (otherHeading.test(line)) { section = ''; continue }
    const parts = line.split(/\s*\|\s*|\s+·\s+/).map((part) => part.trim()).filter(Boolean)
    if ((section === 'education' || !section) && degrees.test(parts[0]) && parts[0].length <= 150) {
      const year = parts.find((part) => /^(19|20)\d{2}$/.test(part))
      const institution = parts.slice(1).find((part) => part !== year && part.length <= 150) || ''
      result.education.push({ qualification: parts[0], institution, completionYear: year ? Number(year) : '' })
    } else if (section === 'experience' && parts.length >= 2 && parts[0].length <= 150 && parts[1].length <= 150) {
      result.experience.push({ jobTitle: parts[0], organisation: parts[1], startDate: '', endDate: '', current: false, dateHint: parts.slice(2).join(' · ') })
    } else if (section === 'certifications' && parts[0].length <= 150 && !/^https?:/i.test(parts[0])) {
      result.certifications.push({ name: parts[0], completionDate: '' })
    }
  }
  for (const key of Object.keys(result)) {
    const seen = new Set()
    result[key] = result[key].filter((item) => {
      const fingerprint = JSON.stringify(item).toLowerCase()
      if (seen.has(fingerprint)) return false
      seen.add(fingerprint)
      return true
    }).slice(0, 10)
  }
  return result
}

export function extractKnownSkills(text, skills) {
  return skills.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, 'iu').test(String(text || ''))
  })
}
