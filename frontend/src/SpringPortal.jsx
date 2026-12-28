import { useCallback, useEffect, useRef, useState } from 'react'
import { platformDownload, platformRequest, talentraApi } from './api/client.ts'
import { extractResumeSuggestions } from '../resumeSuggestions.js'

const field = (name, label, type = 'text', extra = {}) => ({ name, label, type, ...extra })
const parseFields = (form, fields) => Object.fromEntries(fields.map(({ name, type }) => {
  const value = form.get(name)
  return [name, type === 'checkbox' ? value === 'on' : type === 'number' ? (value === '' || value === null ? null : Number(value))
    : type === 'list' ? String(value || '').split(',').map((item) => item.trim()).filter(Boolean) : value || null]
}))

function Field({ spec, value, onChange, prefix = '' }) {
  const { name, label, type, options, required } = spec
  const id = prefix + name
  const common = { id, name, required, ...(onChange ? { value: value ?? '', onChange: (event) => onChange(type === 'checkbox' ? event.target.checked : event.target.value) } : { defaultValue: value ?? '' }) }
  return <div>
    <label htmlFor={id}>{label}</label>
    {type === 'textarea' ? <textarea {...common} />
      : type === 'select' ? <select {...common}><option value="">Select</option>{options.map((option) => {
        const item = typeof option === 'string' ? { value: option, label: option.replaceAll('_', ' ') } : option
        return <option key={item.value} value={item.value}>{item.label}</option>
      })}</select>
        : type === 'checkbox' ? <input id={id} name={name} type="checkbox" {...(onChange ? { checked: Boolean(value), onChange: (event) => onChange(event.target.checked) } : { defaultChecked: Boolean(value) })} />
          : <input {...common} type={type === 'list' ? 'text' : type} min={type === 'number' ? '0' : undefined} />}
  </div>
}

function Form({ fields, initial = {}, onSubmit, submitLabel = 'Save', prefix = '' }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const values = parseFields(new FormData(event.currentTarget), fields)
    setBusy(true); setError('')
    try { await onSubmit(values) } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <form className="profile-form marketplace-panel" onSubmit={submit}>
    {fields.map((spec) => <Field key={spec.name} spec={spec} prefix={prefix}
      value={spec.type === 'list' && Array.isArray(initial[spec.name]) ? initial[spec.name].join(', ') : initial[spec.name]} />)}
    {error && <p role="alert">{error}</p>}
    <button className="primary-button" disabled={busy} type="submit">{busy ? 'Saving…' : submitLabel}</button>
  </form>
}

function Resource({ path, request, revision = 0, children }) {
  const [state, setState] = useState({ loading: true })
  useEffect(() => {
    let active = true
    request(path).then((data) => { if (active) setState({ data }) })
      .catch((error) => { if (active) setState({ error: error.message }) })
    return () => { active = false }
  }, [path, request, revision])
  if (state.error) return <p role="alert">{state.error}</p>
  if (state.loading) return <p role="status">Loading…</p>
  return children(state.data)
}

function Action({ children, action }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <><button className="secondary-button" type="button" disabled={busy} onClick={async () => {
    setBusy(true); setError('')
    try { await action() } catch (err) { setError(err.message) } finally { setBusy(false) }
  }}>{children}</button>{error && <span role="alert">{error}</span>}</>
}

const profileFields = [
  field('headline', 'Headline'), field('summary', 'Summary', 'textarea'), field('city', 'City'), field('country', 'Country'),
  field('experienceYears', 'Experience in years', 'number'), field('remotePreferred', 'Prefer remote work', 'checkbox'),
  field('desiredCurrency', 'Salary currency'), field('desiredSalaryMin', 'Minimum salary', 'number'),
  field('desiredSalaryMax', 'Maximum salary', 'number'), field('skills', 'Skills, separated by commas', 'list'),
  field('portfolioUrl', 'Portfolio URL'), field('profilePublic', 'Visible to recruiters', 'checkbox'),
]
const detailFields = {
  educations: [field('institution', 'Institution', 'text', { required: true }), field('degree', 'Degree', 'text', { required: true }),
    field('fieldOfStudy', 'Field of study'), field('city', 'City'), field('country', 'Country'), field('startDate', 'Start date', 'date'),
    field('endDate', 'End date', 'date'), field('currentStudy', 'Current study', 'checkbox'), field('description', 'Description', 'textarea')],
  experiences: [field('employerName', 'Employer', 'text', { required: true }), field('jobTitle', 'Job title', 'text', { required: true }),
    field('location', 'Location'), field('startDate', 'Start date', 'date', { required: true }), field('endDate', 'End date', 'date'),
    field('currentRole', 'Current role', 'checkbox'), field('description', 'Description', 'textarea')],
  certifications: [field('name', 'Certification', 'text', { required: true }), field('issuer', 'Issuer', 'text', { required: true }),
    field('credentialId', 'Credential ID'), field('credentialUrl', 'Credential URL'), field('issuedAt', 'Issued', 'date'), field('expiresAt', 'Expires', 'date')],
  projects: [field('name', 'Project name', 'text', { required: true }), field('description', 'Description', 'textarea'),
    field('projectUrl', 'Project URL'), field('startDate', 'Start date', 'date'), field('endDate', 'End date', 'date'),
    field('skills', 'Skills', 'list')],
}

function ProfileDetails({ profile, mutate, suggestions }) {
  const [details, setDetails] = useState(() => Object.fromEntries(Object.entries(detailFields).map(([key, fields]) =>
    [key, (profile[key] || []).map((record) => Object.fromEntries(fields.map(({ name }) => [name, Array.isArray(record[name]) ? record[name].join(', ') : record[name] ?? '']))) ])))
  const [error, setError] = useState('')
  const extracted = extractResumeSuggestions(suggestions)
  function addSuggestion(key, item) {
    const record = key === 'educations' ? { degree: item.qualification, institution: item.institution }
      : key === 'experiences' ? { jobTitle: item.jobTitle, employerName: item.organisation }
        : { name: item.name }
    setDetails((previous) => ({ ...previous, [key]: [...previous[key], record] }))
  }
  async function save(event) {
    event.preventDefault(); setError('')
    try {
      const body = Object.fromEntries(Object.entries(detailFields).map(([key, fields]) =>
        [key, details[key].map((record) => parseFields({ get: (name) =>
          fields.find((spec) => spec.name === name)?.type === 'checkbox' ? (record[name] ? 'on' : '') : record[name] }, fields))]))
      await mutate('/candidates/me/profile/details', 'PUT', body)
    } catch (err) { setError(err.message) }
  }
  return <section className="marketplace-panel"><h2>Education and experience</h2>
    <form onSubmit={save}>
      {Object.entries(detailFields).map(([key, fields]) => <section className="marketplace-panel" key={key}>
        <h3>{key[0].toUpperCase() + key.slice(1)}</h3>
        {key !== 'projects' && (extracted[key === 'educations' ? 'education' : key === 'experiences' ? 'experience' : key] || []).map((item, index) =>
          <div className="marketplace-row" key={index}>
            <span>Suggested · {item.qualification || item.jobTitle || item.name} {item.dateHint || ''}</span>
            <button type="button" className="secondary-button" onClick={() => addSuggestion(key, item)}>Add for review</button>
          </div>)}
        {details[key].map((record, index) => <fieldset key={index}>
          <legend>Record {index + 1}</legend>
          {fields.map((spec) => <Field key={spec.name} spec={spec} prefix={`${key}-${index}-`}
            value={record[spec.name]} onChange={(value) => setDetails((previous) => ({
              ...previous, [key]: previous[key].map((item, i) => i === index ? { ...item, [spec.name]: value } : item),
            }))} />)}
          <button type="button" className="secondary-button" onClick={() =>
            setDetails((previous) => ({ ...previous, [key]: previous[key].filter((_item, i) => i !== index) }))}>Remove record</button>
        </fieldset>)}
        <button type="button" className="secondary-button" onClick={() => setDetails((previous) => ({ ...previous, [key]: [...previous[key], {}] }))}>Add record</button>
      </section>)}
      {error && <p role="alert">{error}</p>}<button className="primary-button" type="submit">Save profile details</button>
    </form>
  </section>
}

function JobApplication({ job, request, mutate }) {
  const [answers, setAnswers] = useState({})
  const [coverLetter, setCoverLetter] = useState('')
  const [resumeId, setResumeId] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  async function submit(event) {
    event.preventDefault(); setError('')
    try {
      await mutate(`/jobs/${job.id}/applications`, 'POST', {
        coverLetter, resumeId: resumeId || null, answers: (job.screeningQuestions || []).map((question) => ({ questionId: question.id, answerText: answers[question.id] || '' })),
      })
      setDone(true)
    } catch (err) { setError(err.message) }
  }
  return <section className="marketplace-panel">
    <h2>{job.title}</h2><p>{job.company.name} · {[job.city, job.country].filter(Boolean).join(', ')}</p>
    <p>{job.employmentType} · {job.workMode}</p><p>{job.description}</p>
    <p>{job.responsibilities}</p><p>Skills · {(job.requiredSkills || []).join(', ') || 'Not listed'}</p>
    {job.applyUrl ? <p><a className="primary-button" href={job.applyUrl} target="_blank" rel="noreferrer">Apply on employer site</a></p>
      : done ? <p role="status">Application submitted</p> : <form className="profile-form" onSubmit={submit}>
      <label htmlFor="spring-cover">Cover letter</label>
      <textarea id="spring-cover" value={coverLetter} onChange={(event) => setCoverLetter(event.target.value)} />
      <Resource path="/resumes" request={request}>{(resumes) => <div><label htmlFor="spring-apply-resume">Attach resume</label>
        <select id="spring-apply-resume" value={resumeId} onChange={(event) => setResumeId(event.target.value)}>
          <option value="">No attachment</option>{resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.displayName}</option>)}
        </select></div>}</Resource>
      {(job.screeningQuestions || []).map((question) => <div key={question.id}>
        <label htmlFor={question.id}>{question.prompt}</label>
        {question.answerType === 'TEXT' ? <textarea id={question.id} required={question.required} value={answers[question.id] || ''}
          onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })} />
          : <select id={question.id} required={question.required} value={answers[question.id] || ''}
            onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}>
            <option value="">Select</option>
            {(question.answerType === 'YES_NO' ? ['YES', 'NO'] : question.options || []).map((option) => <option key={option}>{option}</option>)}
          </select>}
      </div>)}
      {error && <p role="alert">{error}</p>}
      <button className="primary-button" type="submit">Apply for role</button>
    </form>}
  </section>
}

function JobDiscovery({ request, mutate, candidate }) {
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState(null)
  return <section className="workspace marketplace-workspace">
    <p className="eyebrow">Opportunity search</p><h1>Jobs</h1>
    <form className="profile-form" onSubmit={(event) => { event.preventDefault(); setSearch(query); setPage(0); setSelected(null) }}>
      <label htmlFor="spring-search">Role, skill or company</label>
      <input id="spring-search" value={query} onChange={(event) => setQuery(event.target.value)} />
      <button className="primary-button" type="submit">Search jobs</button>
    </form>
    {selected && (candidate ? <JobApplication key={selected.id} job={selected} request={request} mutate={mutate} />
      : <section className="marketplace-panel"><h2>{selected.title}</h2><p>{selected.company.name}</p><p>{selected.description}</p>
        {selected.applyUrl && <a className="primary-button" href={selected.applyUrl} target="_blank" rel="noreferrer">Apply on employer site</a>}</section>)}
    {candidate && selected && <Action action={() => mutate(`/candidates/me/saved-jobs/${selected.id}`, 'PUT', { saved: true })}>Save job</Action>}
    <Resource key={`${search}-${page}`} request={request} path={`/jobs?${new URLSearchParams({ q: search, page: String(page), size: '20' })}`}>
      {(result) => <><div className="job-list">{result.content.map((job) => <article className="marketplace-panel" key={job.id}>
        <h2>{job.title}</h2><p>{job.company.name} · {job.city || job.country}</p>
        <button className="secondary-button" type="button" onClick={() => setSelected(job)}>View role</button>
      </article>)}</div>
        {!result.content.length && <p>No matching jobs.</p>}
        <nav className="company-pagination" aria-label="Job pages">
          <button className="secondary-button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page + 1} of {Math.max(1, result.totalPages)}</span>
          <button className="secondary-button" disabled={page + 1 >= result.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav></>}
    </Resource>
  </section>
}

function CandidateProfile({ request, mutate, revision }) {
  const [suggestions, setSuggestions] = useState(null)
  return <section className="workspace marketplace-workspace"><h1>Candidate profile</h1>
    <Resource path="/candidates/me/profile" request={request} revision={revision}>{(profile) => <>
      <Form fields={profileFields} initial={profile} onSubmit={(values) => mutate('/candidates/me/profile', 'PUT', values)} prefix="spring-profile-" />
      <ProfileDetails key={profile.updatedAt || revision} profile={profile} mutate={mutate} suggestions={suggestions} />
    </>}</Resource>
    <ResumePanel request={request} mutate={mutate} revision={revision} onSuggestions={setSuggestions} />
  </section>
}

function ResumePanel({ request, mutate, revision, onSuggestions }) {
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  async function upload(event) {
    event.preventDefault()
    if (!file) return
    const data = new FormData(); data.append('file', file)
    try { await mutate('/resumes', 'POST', data); setFile(null); setError('') } catch (err) { setError(err.message) }
  }
  return <section className="marketplace-panel"><h2>Resumes</h2>
    <form className="profile-form" onSubmit={upload}><label htmlFor="spring-resume">Upload PDF or DOCX</label>
      <input id="spring-resume" type="file" required accept=".pdf,.docx" onChange={(event) => setFile(event.target.files[0])} />
      <button className="primary-button" type="submit">Upload resume</button></form>
    {error && <p role="alert">{error}</p>}
    <Resource path="/resumes" request={request} revision={revision}>{(resumes) => resumes.map((resume) => <article className="marketplace-row" key={resume.id}>
      <span>{resume.displayName}</span>
      <div className="bulk-actions">
        <Action action={async () => { const parsed = await request(`/resumes/${resume.id}/parsed`); onSuggestions(parsed.extractedText || '') }}>Review extracted text</Action>
        <Action action={() => mutate(`/resumes/${resume.id}`, 'DELETE')}>Remove</Action>
      </div>
    </article>)}</Resource>
  </section>
}

function CandidateApplications({ request, mutate, revision }) {
  return <section className="workspace marketplace-workspace"><h1>Applications</h1>
    <Resource path="/applications" request={request} revision={revision}>{(rows) => rows.length ? rows.map((row) => <article className="marketplace-panel" key={row.id}>
      <h2>{row.job.title}</h2><p>{row.job.company.name} · {row.status}</p>
      {!['WITHDRAWN', 'REJECTED', 'OFFERED'].includes(row.status) &&
        <Action action={() => mutate(`/applications/${row.id}/withdraw`, 'PATCH')}>Withdraw</Action>}
      <details><summary>Application timeline</summary><Resource path={`/applications/${row.id}/timeline`} request={request} revision={revision}>
        {(events) => events.map((event, index) => <p key={index}>{event.status} · {new Date(event.changedAt).toLocaleString()}</p>)}
      </Resource></details>
      <ApplicationThread id={row.id} request={request} mutate={mutate} revision={revision} />
    </article>) : <p>No applications yet.</p>}</Resource>
  </section>
}

function ApplicationThread({ id, request, mutate, revision }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  async function send(event) {
    event.preventDefault(); setError('')
    try { await mutate(`/applications/${id}/messages`, 'POST', { messageText: text }); setText('') }
    catch (err) { setError(err.message) }
  }
  return <section className="marketplace-panel">
    <button className="secondary-button" type="button" onClick={() => setOpen(!open)}>{open ? 'Close messages' : 'Application messages'}</button>
    {open && <><Resource path={`/applications/${id}/messages`} request={request} revision={revision}>{(messages) =>
      messages.length ? messages.map((message) => <article className="marketplace-row" key={message.id}>
        <strong>{message.senderName}</strong><p>{message.messageText}</p><small>{new Date(message.createdAt).toLocaleString()}</small>
      </article>) : <p>No messages yet.</p>}</Resource>
      <form className="profile-form" onSubmit={send}><label htmlFor={`message-${id}`}>Message</label>
        <textarea id={`message-${id}`} required maxLength={3000} value={text} onChange={(event) => setText(event.target.value)} />
        {error && <p role="alert">{error}</p>}<button className="primary-button" type="submit">Send message</button></form></>}
  </section>
}

function ShortlistComparison({ rows, request, mutate, revision }) {
  const [selected, setSelected] = useState([])
  return <Resource path="/recruiters/shortlist" request={request} revision={revision}>{(ids) => <section className="marketplace-panel">
    <h2>Shortlist and comparison</h2>
    {rows.map((row) => <div className="marketplace-row" key={row.id}>
      <span>{row.candidate.fullName} · {row.job.title}</span>
      <Action action={() => mutate(`/recruiters/shortlist/${row.id}`, 'PUT', { saved: !ids.includes(row.id) })}>
        {ids.includes(row.id) ? 'Remove from shortlist' : 'Shortlist'}
      </Action>
      {ids.includes(row.id) && <label><input type="checkbox" checked={selected.includes(row.id)} onChange={(event) =>
        setSelected(event.target.checked ? [...selected, row.id] : selected.filter((id) => id !== row.id))} /> Compare</label>}
    </div>)}
    {!!selected.filter((id) => ids.includes(id)).length && <div className="feature-grid">{rows.filter((row) => selected.includes(row.id) && ids.includes(row.id)).map((row) =>
      <article className="feature-panel" key={row.id}><h3>{row.candidate.fullName}</h3><p>{row.job.title}</p><p>{row.status}</p><p>{row.coverLetter || 'No cover letter'}</p></article>)}</div>}
  </section>}</Resource>
}

function Interviews({ request, mutate, revision, token, candidate }) {
  return <section className="workspace marketplace-workspace"><h1>Interviews</h1>
    <Resource path="/interviews" request={request} revision={revision}>{(rows) => rows.length ? rows.map((row) => <article className="marketplace-panel" key={row.id}>
      <h2>{row.jobTitle}</h2><p>{new Date(row.startsAt).toLocaleString()} · {row.durationMinutes} minutes</p>
      <p>{row.status} · {row.candidateResponse}</p>
      <div className="bulk-actions">
        <Action action={() => platformDownload(`/interviews/${row.id}/calendar`, token, 'interview.ics')}>Calendar invite</Action>
        {candidate && row.status === 'SCHEDULED' && ['ACCEPTED', 'DECLINED'].map((response) =>
          <Action key={response} action={() => mutate(`/interviews/${row.id}/response`, 'PATCH', { response })}>{response}</Action>)}
        {!candidate && row.status === 'SCHEDULED' && <Action action={() => mutate(`/interviews/${row.id}/cancel`, 'PATCH')}>Cancel</Action>}
      </div>
    </article>) : <p>No interviews scheduled.</p>}</Resource>
  </section>
}

function SavedSearches({ request, mutate, revision }) {
  const fields = [field('name', 'Alert name', 'text', { required: true }), field('queryText', 'Role or skill'),
    field('country', 'Country'), field('city', 'City'), field('employmentType', 'Employment type', 'select', { options: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE'] }),
    field('workMode', 'Work mode', 'select', { options: ['REMOTE', 'HYBRID', 'ONSITE'] }), field('notifyEmail', 'Email alerts', 'checkbox')]
  return <section className="workspace marketplace-workspace"><h1>Job alerts</h1>
    <Form fields={fields} onSubmit={(values) => mutate('/saved-searches', 'POST', values)} submitLabel="Save alert" prefix="spring-alert-" />
    <Resource path="/saved-searches" request={request} revision={revision}>{(rows) => rows.map((row) => <article className="marketplace-row" key={row.id}>
      <span>{row.name} · {row.queryText}</span><Action action={() => mutate(`/saved-searches/${row.id}`, 'DELETE')}>Remove</Action>
    </article>)}</Resource>
  </section>
}

function SavedJobs({ request, mutate, revision }) {
  return <section className="workspace marketplace-workspace"><h1>Saved jobs</h1>
    <Resource path="/candidates/me/saved-jobs" request={request} revision={revision}>{(jobs) => jobs.length ? jobs.map((job) =>
      <article className="marketplace-panel" key={job.id}><h2>{job.title}</h2><p>{job.company.name} · {job.country}</p>
        {job.applyUrl && <a href={job.applyUrl} target="_blank" rel="noreferrer">Apply on employer site</a>}
        <Action action={() => mutate(`/candidates/me/saved-jobs/${job.id}`, 'PUT', { saved: false })}>Remove saved job</Action>
      </article>) : <p>No saved jobs.</p>}</Resource>
  </section>
}

function Recommendations({ request, mutate, revision }) {
  const fields = ['skills', 'experience', 'education', 'location', 'salary', 'activity'].map((name) =>
    field(name, name[0].toUpperCase() + name.slice(1), 'number'))
  return <section className="workspace marketplace-workspace"><h1>Recommended jobs</h1>
    <details><summary>Recommendation preferences</summary>
      <Resource path="/candidates/me/match-preferences" request={request} revision={revision}>{(weights) =>
        <Form key={JSON.stringify(weights)} fields={fields} initial={weights} onSubmit={(values) =>
          mutate('/candidates/me/match-preferences', 'PUT', Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value ?? 0])))}
          prefix="spring-weight-" submitLabel="Save preferences" />}</Resource>
    </details>
    <Resource path="/recommendations/jobs" request={request} revision={revision}>{(matches) => matches.map((match) =>
      <article className="marketplace-panel" key={match.job.id}><h2>{match.job.title}</h2><p>{match.score}% match · {match.explanation}</p>
        <p>Skills to build · {(match.missingSkills || []).join(', ') || 'None listed'}</p>
        <details><summary>Match breakdown</summary>{Object.entries(match.factors || {}).map(([name, value]) => <p key={name}>{name} · {value}%</p>)}</details>
      </article>)}</Resource>
  </section>
}

function Companies({ request, mutate, revision, recruiter }) {
  const [selected, setSelected] = useState(null)
  const fields = [field('name', 'Company name', 'text', { required: true }), field('slug', 'Company URL name', 'text', { required: true }),
    field('description', 'Description', 'textarea', { required: true }), field('website', 'Website'),
    field('industry', 'Industry'), field('headquartersCountry', 'Headquarters country')]
  return <section className="workspace marketplace-workspace"><h1>Companies</h1>
    {recruiter && <details><summary>Create company</summary>
      <Form fields={fields} onSubmit={(values) => mutate('/companies', 'POST', values)} prefix="spring-company-" submitLabel="Create company" /></details>}
    {selected && <section className="marketplace-panel"><h2>{selected.name}</h2><p>{selected.description}</p>
      <Resource key={selected.id} path={`/companies/${selected.id}/intelligence`} request={request} revision={revision}>
        {(data) => <><h3>Company insights</h3><p>Average rating · {data.averageRating ?? 'No ratings'} · {data.reviewCount} reviews</p></>}
      </Resource>
      <button className="secondary-button" type="button" onClick={() => setSelected(null)}>Close</button>
    </section>}
    <Resource path="/companies" request={request} revision={revision}>{(companies) => companies.map((company) => <article className="marketplace-row" key={company.id}>
      <span><strong>{company.name}</strong> · {company.industry || 'Industry not listed'}</span>
      <button className="secondary-button" type="button" onClick={() => setSelected(company)}>Company details</button>
    </article>)}</Resource>
  </section>
}

function RecruiterWorkspace({ request, mutate, revision, token }) {
  const [candidateSearch, setCandidateSearch] = useState('')
  const [skill, setSkill] = useState('')
  const jobFields = (companies) => [
    field('companyId', 'Company', 'select', { required: true, options: companies.map((company) => ({ value: company.id, label: company.name })) }),
    field('title', 'Job title', 'text', { required: true }), field('description', 'Description', 'textarea', { required: true }),
    field('responsibilities', 'Responsibilities', 'textarea'), field('city', 'City'), field('region', 'Region'),
    field('country', 'Country', 'text', { required: true }), field('currency', 'Currency', 'text', { required: true }),
    field('salaryMin', 'Minimum salary', 'number'), field('salaryMax', 'Maximum salary', 'number'),
    field('experienceMinYears', 'Minimum experience', 'number'), field('experienceMaxYears', 'Maximum experience', 'number'),
    field('employmentType', 'Employment type', 'select', { required: true, options: ['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERNSHIP', 'FREELANCE'] }),
    field('workMode', 'Work mode', 'select', { required: true, options: ['REMOTE', 'HYBRID', 'ONSITE'] }),
    field('requiredSkills', 'Required skills, separated by commas', 'list'),
  ]
  return <section className="workspace marketplace-workspace"><h1>Recruitment workspace</h1>
    <Resource path="/recruiters/pipeline" request={request} revision={revision}>{(pipeline) => <section className="marketplace-panel">
      <h2>Hiring pipeline</h2><p>{pipeline.totalApplications} applications</p>
      {Object.entries(pipeline.byStatus || {}).map(([status, count]) => <p key={status}>{status} · {count}</p>)}
    </section>}</Resource>
    <details><summary>Post a job</summary><Resource path="/companies" request={request} revision={revision}>
      {(companies) => <Form fields={jobFields(companies)} onSubmit={(values) => mutate('/jobs', 'POST', {
        ...values, currency: String(values.currency || '').toUpperCase(), screeningQuestions: [],
      })} prefix="spring-job-" submitLabel="Publish job" />}
    </Resource></details>
    <Resource path="/applications" request={request} revision={revision}>{(rows) => <section className="marketplace-panel">
      <h2>Applications</h2>
      <ShortlistComparison rows={rows} request={request} mutate={mutate} revision={revision} />
      {rows.map((row) => <article className="marketplace-panel" key={row.id}><h3>{row.candidate.fullName} · {row.job.title}</h3>
        <p>{row.status}</p><p>{row.coverLetter}</p>
        {row.resumeId && <Action action={() => platformDownload(`/resumes/${row.resumeId}/download`, token, 'resume')}>Download attached resume</Action>}
        <ApplicationThread id={row.id} request={request} mutate={mutate} revision={revision} />
        <Form fields={[field('status', 'New status', 'select', { required: true, options: ['IN_REVIEW', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'REJECTED'] }),
          field('note', 'Decision note', 'textarea')]} onSubmit={(values) => mutate(`/applications/${row.id}/status`, 'PATCH', values)}
          prefix={`status-${row.id}-`} submitLabel="Update status" />
        <Form fields={[field('noteText', 'Recruiter note', 'textarea', { required: true })]}
          onSubmit={(values) => mutate(`/recruiters/applications/${row.id}/notes`, 'POST', values)}
          prefix={`note-${row.id}-`} submitLabel="Add note" />
        <Form fields={[field('startsAt', 'Interview time', 'datetime-local', { required: true }),
          field('durationMinutes', 'Duration in minutes', 'number', { required: true }), field('meetingUrl', 'Meeting URL')]}
          onSubmit={(values) => mutate(`/interviews/applications/${row.id}`, 'POST', {
            ...values, startsAt: new Date(values.startsAt).toISOString(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          })} prefix={`schedule-${row.id}-`} submitLabel="Schedule interview" />
      </article>)}
    </section>}</Resource>
    <section className="marketplace-panel"><h2>Candidate search</h2>
      <form onSubmit={(event) => { event.preventDefault(); setCandidateSearch(skill) }}>
        <label htmlFor="spring-candidate-skill">Skill</label><input id="spring-candidate-skill" value={skill} onChange={(event) => setSkill(event.target.value)} />
        <button className="primary-button" type="submit">Search</button>
      </form>
      <Resource key={candidateSearch} path={`/recruiters/candidates?${new URLSearchParams({ skill: candidateSearch, size: '50' })}`} request={request}>
        {(result) => result.content.map((person) => <article className="marketplace-row" key={person.accountId}>
          <span>{person.fullName} · {person.headline || 'Candidate'}</span><span>{(person.skills || []).join(', ')}</span>
        </article>)}
      </Resource>
    </section>
  </section>
}

function AdminWorkspace({ request, mutate, revision }) {
  return <section className="workspace marketplace-workspace"><h1>Administration</h1>
    <Resource path="/admin/overview" request={request} revision={revision}>{(overview) =>
      <section className="marketplace-panel"><h2>Platform overview</h2><div className="feature-grid">
        {Object.entries(overview).map(([key, value]) => <div className="feature-panel" key={key}><strong>{value}</strong><p>{key.replace(/([A-Z])/g, ' $1')}</p></div>)}
      </div></section>}</Resource>
    <Resource path="/admin/jobs/pending" request={request} revision={revision}>{(jobs) => <section className="marketplace-panel">
      <h2>Job moderation</h2>{jobs.map((job) => <article className="marketplace-row" key={job.id}><span>{job.title} · {job.company.name}</span>
        <div className="bulk-actions">{['OPEN', 'REJECTED'].map((status) => <Action key={status} action={() =>
          mutate(`/admin/jobs/${job.id}/moderation`, 'PATCH', { status })}>{status}</Action>)}</div>
      </article>)}
    </section>}</Resource>
    <Resource path="/admin/users" request={request} revision={revision}>{(users) => <section className="marketplace-panel">
      <h2>Accounts</h2>{users.map((user) => <article className="marketplace-row" key={user.id}>
        <span>{user.fullName} · {user.role}</span>
        <Action action={() => mutate(`/admin/users/${user.id}/activation`, 'PATCH', { active: !user.active })}>{user.active ? 'Deactivate' : 'Activate'}</Action>
      </article>)}
    </section>}</Resource>
    <Resource path="/companies" request={request} revision={revision}>{(companies) => <section className="marketplace-panel">
      <h2>Company verification</h2>{companies.filter((company) => !company.verified).map((company) => <article className="marketplace-row" key={company.id}>
        <span>{company.name}</span><Action action={() => mutate(`/admin/companies/${company.id}/verification`, 'PATCH', { active: true })}>Verify</Action>
      </article>)}
    </section>}</Resource>
  </section>
}

function SignIn({ onSession }) {
  const [register, setRegister] = useState(false)
  const [error, setError] = useState('')
  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      const session = register
        ? await talentraApi.register(form.get('email'), form.get('password'), form.get('fullName'), form.get('role'))
        : await talentraApi.login(form.get('email'), form.get('password'))
      onSession(session)
    } catch (err) { setError(err.message) }
  }
  return <section className="workspace marketplace-panel"><h1>{register ? 'Create account' : 'Sign in'}</h1>
    <form className="profile-form" onSubmit={submit}>
      {register && <><label htmlFor="spring-name">Full name</label><input id="spring-name" name="fullName" required />
        <label htmlFor="spring-role">Role</label><select id="spring-role" name="role"><option>CANDIDATE</option><option>RECRUITER</option></select></>}
      <label htmlFor="spring-email">Email</label><input id="spring-email" name="email" type="email" required />
      <label htmlFor="spring-password">Password</label><input id="spring-password" name="password" type="password" required />
      {error && <p role="alert">{error}</p>}
      <button className="primary-button" type="submit">{register ? 'Register' : 'Sign in'}</button>
    </form>
    <button className="text-button" type="button" onClick={() => { setRegister(!register); setError('') }}>{register ? 'Sign in instead' : 'Create an account'}</button>
  </section>
}

export function SpringPortal() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('talentra-spring-session')) || null } catch { return null }
  })
  const [view, setView] = useState('jobs')
  const [revision, setRevision] = useState(0)
  const [notice, setNotice] = useState('')
  const sessionRef = useRef(session)
  const refreshRef = useRef(null)
  const token = session?.accessToken
  const role = session?.user?.role
  const saveSession = useCallback((next) => {
    sessionRef.current = next
    setSession(next); setView('jobs')
    if (next) sessionStorage.setItem('talentra-spring-session', JSON.stringify(next))
    else sessionStorage.removeItem('talentra-spring-session')
  }, [])
  const authenticatedRequest = useCallback(async (path, init = {}) => {
    const current = sessionRef.current
    try {
      return await platformRequest(path, init, current?.accessToken)
    } catch (error) {
      if (error.status !== 401 || !current?.refreshToken) throw error
      if (sessionRef.current === current) {
        if (!refreshRef.current || refreshRef.current.session !== current) {
          const promise = talentraApi.refresh(current.refreshToken).then((next) => {
            if (sessionRef.current === current) {
              sessionRef.current = next
              setSession(next)
              sessionStorage.setItem('talentra-spring-session', JSON.stringify(next))
            }
          }).catch((refreshError) => {
            if (refreshError.status === 401 && sessionRef.current === current) {
              saveSession(null)
              setView('login'); setNotice('Your session expired. Sign in again to continue.')
            }
            throw refreshError
          }).finally(() => {
            if (refreshRef.current?.session === current) refreshRef.current = null
          })
          refreshRef.current = { session: current, promise }
        }
        await refreshRef.current.promise
      }
      const refreshed = sessionRef.current
      if (!refreshed || refreshed === current) throw error
      return platformRequest(path, init, refreshed.accessToken)
    }
  }, [saveSession])
  const request = useCallback((path) => authenticatedRequest(path), [authenticatedRequest])
  const mutate = useCallback(async (path, method, body) => {
    const result = await authenticatedRequest(path, { method, ...(body !== undefined ? { body: body instanceof FormData ? body : JSON.stringify(body) } : {}) })
    setRevision((value) => value + 1); setNotice('Changes saved')
    return result
  }, [authenticatedRequest])
  const nav = [['jobs', 'Jobs'], ['companies', 'Companies'],
    ...(role === 'CANDIDATE' ? [['profile', 'Profile'], ['applications', 'Applications'], ['saved', 'Saved jobs'], ['alerts', 'Job alerts'], ['interviews', 'Interviews'], ['matches', 'Matches']] : []),
    ...(role === 'RECRUITER' ? [['recruitment', 'Recruitment'], ['interviews', 'Interviews']] : []),
    ...(role === 'ADMIN' ? [['admin', 'Admin']] : []), ...(session ? [['notifications', 'Notifications']] : [])]
  return <>
    <header className="topbar"><button className="brand" onClick={() => setView('jobs')}><span className="brand-mark">T</span>Talentra</button>
      <nav className="desktop-nav spring-nav">{nav.map(([key, label]) => <button type="button" className={view === key ? 'active' : ''} key={key}
        onClick={() => { setView(key); setNotice('') }}>{label}</button>)}</nav>
      <div className="top-actions">{session ? <button className="secondary-button" type="button" onClick={() => saveSession(null)}>Sign out</button>
        : <button className="login-button" type="button" onClick={() => setView('login')}>Sign in</button>}</div>
    </header>
    <main>{notice && <p role="status">{notice} <button className="text-button" onClick={() => setNotice('')}>Dismiss</button></p>}
      {view === 'jobs' && <JobDiscovery request={request} mutate={mutate} candidate={role === 'CANDIDATE'} />}
      {view === 'companies' && <Companies request={request} mutate={mutate} revision={revision} recruiter={role === 'RECRUITER'} />}
      {view === 'login' && <SignIn onSession={saveSession} />}
      {role === 'CANDIDATE' && view === 'profile' && <CandidateProfile request={request} mutate={mutate} revision={revision} />}
      {role === 'CANDIDATE' && view === 'applications' && <CandidateApplications request={request} mutate={mutate} revision={revision} />}
      {role === 'CANDIDATE' && view === 'alerts' && <SavedSearches request={request} mutate={mutate} revision={revision} />}
      {role === 'CANDIDATE' && view === 'saved' && <SavedJobs request={request} mutate={mutate} revision={revision} />}
      {role === 'CANDIDATE' && view === 'matches' && <Recommendations request={request} mutate={mutate} revision={revision} />}
      {role === 'RECRUITER' && view === 'recruitment' && <RecruiterWorkspace request={request} mutate={mutate} revision={revision} token={token} />}
      {session && ['CANDIDATE', 'RECRUITER'].includes(role) && view === 'interviews' && <Interviews request={request} mutate={mutate} revision={revision} token={token} candidate={role === 'CANDIDATE'} />}
      {role === 'ADMIN' && view === 'admin' && <AdminWorkspace request={request} mutate={mutate} revision={revision} />}
      {session && view === 'notifications' && <section className="workspace marketplace-workspace"><h1>Notifications</h1>
        <Resource path="/notifications" request={request} revision={revision}>{(rows) => rows.map((row) => <article className="marketplace-panel" key={row.id}>
          <h2>{row.title}</h2><p>{row.message}</p>{!row.readAt && <Action action={() => mutate(`/notifications/${row.id}/read`, 'PATCH')}>Mark read</Action>}
        </article>)}</Resource></section>}
    </main>
  </>
}
