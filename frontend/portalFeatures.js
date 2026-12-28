export function buildTimeline(application, history) {
  const events = [{ status: 'APPLIED', at: application.application_date }]
  for (const row of history) {
    if (events.at(-1).status !== row.new_status) {
      events.push({ status: row.new_status, at: row.changed_at })
    }
  }
  return events
}

const applicationStages = [
  { label: 'Submitted', detail: 'Application received', statuses: ['APPLIED'] },
  { label: 'Review', detail: 'Employer review', statuses: ['SHORTLISTED'] },
  { label: 'Interview', detail: 'Interview process', statuses: ['INTERVIEW'] },
  { label: 'Decision', detail: 'Final outcome', statuses: ['OFFERED', 'SELECTED', 'REJECTED', 'WITHDRAWN', 'COMPLETED'] },
]

export function buildApplicationProgress(events) {
  const current = events.at(-1)?.status || 'APPLIED'
  const currentIndex = applicationStages.findIndex((stage) => stage.statuses.includes(current))
  return {
    current,
    currentIndex: Math.max(currentIndex, 0),
    closed: ['REJECTED', 'WITHDRAWN'].includes(current),
    stages: applicationStages,
  }
}

export function jobRelevance(job, query) {
  const terms = [...new Set(String(query || '').toLowerCase().trim().split(/\s+/).filter(Boolean))]
  const title = String(job.job_title || '').toLowerCase()
  const skills = String(job.skills || '').toLowerCase()
  const company = String(job.company_name || '').toLowerCase()
  return terms.reduce((score, term) => score
    + (title === term ? 8 : title.includes(term) ? 5 : 0)
    + (skills.includes(term) ? 3 : 0)
    + (company.includes(term) ? 1 : 0), 0)
}

export function buildInterviewCalendar(interview, now = new Date()) {
  const start = new Date(interview.scheduled_at)
  const end = new Date(start.getTime() + Number(interview.duration_minutes || 60) * 60000)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw new Error('Interview date is unavailable')
  const stamp = (date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z')
  const escape = (value) => String(value || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,')
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Talentra//Interviews//EN',
    'BEGIN:VEVENT', `UID:talentra-interview-${interview.id}@talentra.local`,
    `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${escape(`Interview · ${interview.job_title} · ${interview.company_name}`)}`,
    `DESCRIPTION:${escape(interview.meeting_url || 'Interview scheduled in Talentra')}`,
    'END:VEVENT', 'END:VCALENDAR', '',
  ].join('\r\n')
}

export function orderJobResults(jobs, sort, query = '') {
  const currencyOrder = (left, right) => String(left.currency_code || 'INR').localeCompare(String(right.currency_code || 'INR'))
  const compare = {
    'salary-high': (left, right) => currencyOrder(left, right) || Number(right.salary_max || 0) - Number(left.salary_max || 0),
    'salary-low': (left, right) => currencyOrder(left, right) || Number(left.salary_min || 0) - Number(right.salary_min || 0),
    company: (left, right) => String(left.company_name || '').localeCompare(String(right.company_name || ''), 'en'),
    relevance: (left, right) => jobRelevance(right, query) - jobRelevance(left, query)
      || Number(right.job_id || 0) - Number(left.job_id || 0),
    recent: (left, right) => Number(right.job_id || 0) - Number(left.job_id || 0),
  }[sort] || ((left, right) => Number(right.job_id || 0) - Number(left.job_id || 0))
  return [...jobs].sort(compare)
}

export function orderCompanyDirectory(companies, { query = '', industry = '', sort = 'roles' } = {}) {
  const term = String(query).trim().toLocaleLowerCase('en')
  const selectedIndustry = String(industry).trim().toLocaleLowerCase('en')
  const filtered = companies.filter((company) => {
    const searchable = [company.company_name, company.industry, company.company_description, company.city]
      .filter(Boolean).join(' ').toLocaleLowerCase('en')
    return (!term || searchable.includes(term))
      && (!selectedIndustry || String(company.industry || '').toLocaleLowerCase('en') === selectedIndustry)
  })
  const compareName = (left, right) => String(left.company_name || '').localeCompare(String(right.company_name || ''), 'en', { sensitivity: 'base' })
  const comparators = {
    roles: (left, right) => Number(right.open_roles || 0) - Number(left.open_roles || 0) || compareName(left, right),
    name: compareName,
    founded: (left, right) => Number(right.founded_year || 0) - Number(left.founded_year || 0) || compareName(left, right),
  }
  return [...filtered].sort(comparators[sort] || comparators.roles)
}

export function buildRoadmap(job, requiredSkills, candidateSkills) {
  const known = new Set(candidateSkills.map((s) => s.toLowerCase().trim()))
  const matched = requiredSkills.filter((s) => known.has(s.toLowerCase().trim()))
  const missing = requiredSkills.filter((s) => !known.has(s.toLowerCase().trim()))
  const steps = [
    {
      phase: 'understand',
      title: 'Review the target role',
      detail: `Compare the responsibilities and listed requirements for ${job.job_title} with your recent experience. Note the parts you can already demonstrate.`,
    },
    ...missing.slice(0, 5).map((skill) => ({
      phase: 'build',
      title: `Practice ${skill}`,
      detail: `Choose one focused exercise in ${skill}, complete it, and write down what you learned and where you used it.`,
    })),
    {
      phase: 'prove',
      title: 'Build a role-relevant example',
      detail: 'Create one small project that demonstrates the target-role skills. Include a short explanation of the problem, your approach, and the result.',
    },
    {
      phase: 'apply',
      title: 'Prepare your application',
      detail: 'Update your resume with evidence that matches this role, then practice explaining your project and decisions clearly.',
    },
  ]
  return { job, matched, missing, steps }
}
