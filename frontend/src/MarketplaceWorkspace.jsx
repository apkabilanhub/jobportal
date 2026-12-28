import { useCallback, useEffect, useState } from 'react'
import { buildInterviewCalendar } from '../portalFeatures.js'

const dateLabel = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString()
}

export function ConversationWorkspace({ api, role, initialId }) {
  const [threads, setThreads] = useState([])
  const [selected, setSelected] = useState(initialId || '')
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    let active = true
    api('/api/conversations').then((rows) => {
      if (!active) return
      setThreads(rows)
      setSelected((current) => current || rows[0]?.application_id || '')
    }).catch((err) => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [api])

  const loadMessages = useCallback(async (id) => {
    const rows = await api(`/api/conversations/${id}`)
    return rows
  }, [api])

  useEffect(() => {
    if (!selected) return
    let active = true
    loadMessages(selected).then((rows) => { if (active) setMessages(rows) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [selected, loadMessages])

  async function send(event) {
    event.preventDefault()
    if (!draft.trim() || !selected || sending) return
    setSending(true)
    setError('')
    try {
      await api(`/api/conversations/${selected}`, { method: 'POST', body: JSON.stringify({ message: draft }) })
      setDraft('')
      setMessages(await loadMessages(selected))
    } catch (err) { setError(err.message) }
    finally { setSending(false) }
  }
  const current = threads.find((thread) => String(thread.application_id) === String(selected))
  return <section className="workspace marketplace-workspace">
    <p className="eyebrow">Application communication</p><h1>Messages</h1>
    <p>Discuss an application with the hiring team or candidate.</p>
    {error && <p role="alert">{error}</p>}
    {loading && <p role="status">Loading conversations…</p>}
    {!loading && !threads.length && <p className="empty-state">Conversations become available when an application is submitted.</p>}
    {!!threads.length && <div className="marketplace-columns">
      <aside className="marketplace-panel" aria-label="Conversations">
        {threads.map((thread) => <button key={thread.application_id} type="button"
          className={String(selected) === String(thread.application_id) ? 'thread-button is-selected' : 'thread-button'}
          disabled={sending} onClick={() => { setSelected(thread.application_id); setDraft(''); setMessages([]); setError('') }}>
          <strong>{thread.job_title}</strong><span>{role === 'CANDIDATE' ? thread.company_name : `${thread.first_name} ${thread.last_name}`}</span>
        </button>)}
      </aside>
      <section className="marketplace-panel" aria-label="Conversation">
        <h2>{current?.job_title || 'Application conversation'}</h2>
        <button className="text-button" type="button" onClick={async () => {
          try { setMessages(await loadMessages(selected)); setError('') } catch (err) { setError(err.message) }
        }}>Refresh messages</button>
        <div className="conversation-messages" aria-live="polite">
          {messages.map((message) => <article key={message.message_id}><strong>{message.sender_name}</strong>
            <time>{dateLabel(message.created_at)}</time><p>{message.message_text}</p></article>)}
          {!messages.length && <p>No messages yet. Start the conversation below.</p>}
        </div>
        <form onSubmit={send} className="profile-form">
          <label htmlFor="conversation-draft">Your message</label>
          <textarea id="conversation-draft" required maxLength="3000" value={draft} onChange={(event) => setDraft(event.target.value)} />
          <button className="primary-button" disabled={sending || !draft.trim()} type="submit">{sending ? 'Sending…' : 'Send message'}</button>
        </form>
      </section>
    </div>}
  </section>
}

export function JobAlertWorkspace({ api, initialKeyword = '', initialLocation = '', onOpenJob }) {
  const [keyword, setKeyword] = useState(initialKeyword)
  const [location, setLocation] = useState(initialLocation)
  const [data, setData] = useState({ alerts: [], matches: [] })
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const reload = useCallback(async () => setData(await api('/api/job-alerts')), [api])
  useEffect(() => {
    let active = true
    api('/api/job-alerts').then((result) => { if (active) setData(result) }).catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api])
  async function save(event) {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await api('/api/job-alerts', { method: 'POST', body: JSON.stringify({ keyword, location }) })
      setNotice(result.message); await reload(); setKeyword(''); setLocation('')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  async function remove(id) {
    try {
      await api(`/api/job-alerts/${id}`, { method: 'DELETE' })
      await reload(); setError(''); setNotice('Job alert removed')
    } catch (err) { setError(err.message) }
  }
  return <section className="workspace marketplace-workspace">
    <p className="eyebrow">Job discovery</p><h1>Job alerts</h1>
    <p>Save a role, skill, or location and return here to see matching listings.</p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    <form className="profile-form marketplace-panel" onSubmit={save}>
      <label htmlFor="alert-keyword">Role or skill</label>
      <input id="alert-keyword" maxLength="100" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
      <label htmlFor="alert-location">Location</label>
      <input id="alert-location" maxLength="100" value={location} onChange={(event) => setLocation(event.target.value)} />
      <button className="primary-button" type="submit" disabled={busy || (!keyword.trim() && !location.trim())}>Save alert</button>
    </form>
    <div className="marketplace-columns">
      <section className="marketplace-panel"><h2>Saved alerts</h2>
        {data.alerts.map((alert) => <article className="marketplace-row" key={alert.job_alert_id}>
          <span>{[alert.keyword, alert.location].filter(Boolean).join(' · ') || 'General alert'}</span>
          <button className="secondary-button" type="button" onClick={() => remove(alert.job_alert_id)}>Remove</button>
        </article>)}
        {!data.alerts.length && <p>No saved alerts yet.</p>}
      </section>
      <section className="marketplace-panel"><h2>Matching listings</h2>
        {data.matches.map((match) => <article className="marketplace-row" key={`${match.job_alert_id}-${match.job_id}`}>
          <span><strong>{match.job_title}</strong> · {match.company_name}</span>
          <button className="secondary-button" type="button" onClick={() => onOpenJob(match)}>View job</button>
        </article>)}
        {!data.matches.length && <p>No matching listings yet.</p>}
      </section>
    </div>
  </section>
}

export function RecruiterShortlist({ api, applications, onMessage }) {
  const [ids, setIds] = useState([])
  const [error, setError] = useState('')
  const [compare, setCompare] = useState(false)
  useEffect(() => {
    let active = true
    api('/api/recruiter/shortlist').then((result) => { if (active) setIds(result) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api])
  async function toggle(id) {
    setError('')
    const saved = !ids.includes(id)
    try {
      await api(`/api/recruiter/shortlist/${id}`, { method: 'PUT', body: JSON.stringify({ saved }) })
      setIds((previous) => saved ? [...previous, id] : previous.filter((item) => item !== id))
    } catch (err) { setError(err.message) }
  }
  const shortlisted = applications.filter((application) => ids.includes(application.application_id))
  return <section className="marketplace-panel">
    <h2>Candidate shortlist</h2><p>Save applications for your own review and compare their details.</p>
    {error && <p role="alert">{error}</p>}
    <button className="secondary-button" type="button" onClick={() => setCompare(!compare)}>{compare ? 'Hide comparison' : `Compare shortlist (${shortlisted.length})`}</button>
    {compare && <div className="marketplace-columns">
      {shortlisted.map((item) => <article className="marketplace-panel" key={item.application_id}>
        <h3>{item.first_name} {item.last_name}</h3><p>{item.job_title} · {item.company_name}</p>
        <p>{item.current_job_title || 'Current role not provided'}</p>
        <p>{item.city || 'Location not provided'} · {item.status}</p>
        <p>{item.total_experience ?? '—'} years experience · {item.highest_qualification || 'Qualification not provided'}</p>
        <p>Skills · {item.candidate_skills || 'Not listed'}</p>
        <button className="text-button" type="button" onClick={() => onMessage(item.application_id)}>Message</button>
      </article>)}
      {!shortlisted.length && <p>Add applications to your shortlist below.</p>}
    </div>}
    {applications.map((item) => <article className="marketplace-row" key={item.application_id}>
      <span>{item.first_name} {item.last_name} · {item.job_title}</span>
      <div className="bulk-actions">
        <button className="secondary-button" type="button" onClick={() => toggle(item.application_id)}>{ids.includes(item.application_id) ? 'Remove from shortlist' : 'Add to shortlist'}</button>
        <button className="secondary-button" type="button" onClick={() => onMessage(item.application_id)}>Message</button>
      </div>
    </article>)}
    {!applications.length && <p>No applications to review yet.</p>}
  </section>
}

export function ProfileSkillsEditor({ api, onSaved }) {
  const [skills, setSkills] = useState([])
  const [suggested, setSuggested] = useState([])
  const [value, setValue] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let active = true
    api('/api/profile/skills').then((data) => {
      if (!active) return
      setSkills(data.skills); setSuggested(data.suggested); setValue(data.skills.join(', '))
    }).catch((err) => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [api])
  const currentSkills = [...new Set(value.split(',').map((skill) => skill.trim()).filter(Boolean))]
  const additions = suggested.filter((skill) => !currentSkills.some((current) => current.toLowerCase() === skill.toLowerCase()))
  async function save(event) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    try {
      const result = await api('/api/profile/skills', { method: 'PUT', body: JSON.stringify({ skills: currentSkills }) })
      setSkills(currentSkills); setNotice(result.message)
      await onSaved?.()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  return <section className="marketplace-panel">
    <h2>Profile skills</h2>
    <p>Review skills found in your uploaded resume before adding them to your profile.</p>
    {loading && <p role="status">Loading skills…</p>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {!!additions.length && <div className="bulk-actions">
      {additions.map((skill) => <button className="secondary-button" type="button" key={skill} onClick={() => setValue([...currentSkills, skill].join(', '))}>Add {skill}</button>)}
    </div>}
    <form className="profile-form" onSubmit={save}>
      <label htmlFor="profile-skills">Skills, separated by commas</label>
      <textarea id="profile-skills" value={value} onChange={(event) => setValue(event.target.value)} disabled={loading} />
      <button className="primary-button" type="submit" disabled={loading || saving || currentSkills.length > 50 || value === skills.join(', ')}>Save skills</button>
    </form>
  </section>
}

const weightLabels = {
  skills: 'Skills', experience: 'Experience', education: 'Education',
  location: 'Location', salary: 'Salary', activity: 'Saved and applied roles',
}

export function MatchPreferencesEditor({ api, onSaved }) {
  const [weights, setWeights] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    let active = true
    api('/api/match-preferences').then((result) => { if (active) setWeights(result) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api])
  async function save(event) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    try {
      const result = await api('/api/match-preferences', { method: 'PUT', body: JSON.stringify(weights) })
      setNotice(result.message); await onSaved?.()
    } catch (err) { setError(err.message) }
    finally { setSaving(false) }
  }
  return <section className="marketplace-panel">
    <h2>Recommendation preferences</h2>
    <p>Adjust how much each factor contributes to your job match score. Saved and applied roles are used only when their weight is above zero.</p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {!weights && !error && <p role="status">Loading preferences…</p>}
    {weights && <form className="profile-form" onSubmit={save}>
      {Object.entries(weightLabels).map(([key, label]) => <div key={key}>
        <label htmlFor={`weight-${key}`}>{label} · {weights[key]}</label>
        <input id={`weight-${key}`} type="range" min="0" max="100" value={weights[key]}
          onChange={(event) => setWeights({ ...weights, [key]: Number(event.target.value) })} />
      </div>)}
      <button className="primary-button" type="submit" disabled={saving || !Object.values(weights).some(Boolean)}>Save preferences</button>
    </form>}
  </section>
}

export function MatchBreakdown({ match }) {
  const scores = [
    ['Skills', match.skill_match_score], ['Experience', match.experience_score],
    ['Education', match.education_score], ['Location', match.location_score],
    ['Salary', match.salary_score], ['Saved and applied roles', match.activity_score],
  ].filter(([, value]) => value !== null && value !== undefined)
  return <details className="match-breakdown">
    <summary>Match breakdown</summary>
    <dl>{scores.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{Math.round(Number(value))}%</dd></div>)}</dl>
  </details>
}

export function HiringAnalytics({ api }) {
  const [metrics, setMetrics] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api('/api/recruitment/analytics').then((data) => { if (active) setMetrics(data) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api])
  if (error) return <p role="alert">{error}</p>
  if (!metrics) return <p role="status">Loading hiring analytics…</p>
  const total = Number(metrics.applications || 0)
  const offers = Number(metrics.offers || 0)
  return <section className="marketplace-panel">
    <h2>Hiring analytics</h2>
    <div className="feature-grid">
      <div className="feature-panel"><strong>{total}</strong><p>Applications</p></div>
      <div className="feature-panel"><strong>{total ? Math.round(offers / total * 100) : 0}%</strong><p>Currently at offer or selected</p></div>
      <div className="feature-panel"><strong>{metrics.hours_to_interview == null ? '—' : (Number(metrics.hours_to_interview) / 24).toFixed(1)}</strong><p>Average days to recorded interview</p></div>
    </div>
  </section>
}

export function InterviewWorkspace({ api }) {
  const [interviews, setInterviews] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const reload = useCallback(async () => setInterviews(await api('/api/my-interviews')), [api])
  useEffect(() => {
    let active = true
    api('/api/my-interviews').then((result) => { if (active) setInterviews(result) })
      .catch((err) => { if (active) setError(err.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [api])
  async function respond(id, response) {
    try {
      await api(`/api/my-interviews/${id}/response`, { method: 'PUT', body: JSON.stringify({ response }) })
      await reload(); setError(''); setNotice('Interview response saved')
    } catch (err) { setError(err.message) }
  }
  function download(interview) {
    try {
      const blob = new Blob([buildInterviewCalendar(interview)], { type: 'text/calendar;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = `interview-${interview.id}.ics`; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) { setError(err.message) }
  }
  return <section className="workspace marketplace-workspace">
    <p className="eyebrow">Application planning</p><h1>Interviews</h1>
    {loading && <p role="status">Loading interviews…</p>}
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {!loading && !interviews.length && <p className="empty-state">No interviews scheduled yet.</p>}
    {interviews.map((interview) => <article className="marketplace-panel" key={interview.id}>
      <h2>{interview.job_title}</h2><p>{interview.company_name} · {dateLabel(interview.scheduled_at)}</p>
      <p>{interview.duration_minutes} minutes · {interview.response_status || 'Awaiting response'}</p>
      {interview.interview_status === 'SCHEDULED' && <div className="bulk-actions">
        <button className="secondary-button" type="button" onClick={() => respond(interview.id, 'ACCEPTED')}>Accept</button>
        <button className="secondary-button" type="button" onClick={() => respond(interview.id, 'DECLINED')}>Decline</button>
        <button className="secondary-button" type="button" onClick={() => download(interview)}>Download calendar invite</button>
      </div>}
    </article>)}
  </section>
}

function localDateTime(epoch) {
  const date = new Date(Number(epoch) * 1000)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export function ManageInterviews({ api, applications }) {
  const [applicationId, setApplicationId] = useState('')
  const [rows, setRows] = useState([])
  const [editing, setEditing] = useState(null)
  const [time, setTime] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!applicationId) return
    let active = true
    api(`/api/recruiter/applications/${applicationId}/interviews`).then((result) => { if (active) setRows(result) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api, applicationId])
  async function update(id, cancel = false) {
    setBusy(true); setError(''); setNotice('')
    try {
      await api(`/api/recruiter/interviews/${id}`, {
        method: 'PATCH', body: JSON.stringify(cancel ? { cancel: true } : { startsAt: new Date(time).toISOString() }),
      })
      setRows(await api(`/api/recruiter/applications/${applicationId}/interviews`))
      setEditing(null); setNotice(cancel ? 'Interview cancelled' : 'Interview rescheduled')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  async function queueCalendar(id) {
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await api(`/api/recruiter/interviews/${id}/calendar-sync`, { method: 'POST' })
      setNotice(result.message)
      setRows(await api(`/api/recruiter/applications/${applicationId}/interviews`))
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <section className="marketplace-panel">
    <h2>Manage interviews</h2>
    <label htmlFor="manage-interview-application">Application</label>
    <select id="manage-interview-application" value={applicationId} onChange={(event) => {
      setApplicationId(event.target.value); setRows([]); setEditing(null); setError(''); setNotice('')
    }}>
      <option value="">Select application</option>
      {applications.map((item) => <option key={item.application_id} value={item.application_id}>{item.first_name} {item.last_name} · {item.job_title}</option>)}
    </select>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {applicationId && !rows.length && <p>No interviews to display.</p>}
    {rows.map((row) => <article className="marketplace-panel" key={row.id}>
      <strong>{dateLabel(Number(row.start_epoch) * 1000)}</strong>
      <span>{row.duration_minutes} minutes · {row.interview_status}</span>
      {!!row.calendar_sync?.length && <span>Calendar sync · {row.calendar_sync.map((item) => `${item.provider}: ${item.state}`).join(', ')}</span>}
      {row.interview_status !== 'CANCELLED' && <button className="secondary-button" type="button" disabled={busy}
        onClick={() => queueCalendar(row.id)}>Queue calendar sync</button>}
      {row.interview_status === 'SCHEDULED' && (editing?.id === row.id ? (
        <div className="bulk-actions">
          {editing.cancel ? <button className="secondary-button" type="button" disabled={busy} onClick={() => update(row.id, true)}>Confirm cancellation</button>
            : <><label htmlFor="new-interview-time">New time</label><input id="new-interview-time" type="datetime-local" value={time} onChange={(event) => setTime(event.target.value)} />
              <button className="secondary-button" type="button" disabled={busy || !time} onClick={() => update(row.id)}>Save new time</button></>}
          <button className="text-button" type="button" onClick={() => setEditing(null)}>Back</button>
        </div>
      ) : <div className="bulk-actions">
        <button className="secondary-button" type="button" onClick={() => { setTime(localDateTime(row.start_epoch)); setEditing({ id: row.id }) }}>Reschedule</button>
        <button className="secondary-button" type="button" onClick={() => setEditing({ id: row.id, cancel: true })}>Cancel interview</button>
      </div>)}
    </article>)}
  </section>
}

export function PostingCompanySelect({ api }) {
  const [companies, setCompanies] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    api('/api/posting-companies').then((rows) => { if (active) setCompanies(rows) })
      .catch((err) => { if (active) setError(err.message) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [api])
  return <div>
    <label htmlFor="posting-company">Company *</label>
    <select id="posting-company" name="companyId" required disabled={loading || !companies.length} defaultValue="">
      <option value="">{loading ? 'Loading companies…' : 'Select an assigned company'}</option>
      {companies.map((company) => <option key={company.company_id} value={company.company_id}>{company.company_name}</option>)}
    </select>
    {error && <p role="alert">{error}</p>}
    {!loading && !error && !companies.length && <p role="status">An administrator must assign a company before you can publish.</p>}
  </div>
}

export function CompanyAssignmentWorkspace({ api, users, companies }) {
  const [userId, setUserId] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  async function save(event) {
    event.preventDefault()
    setError(''); setNotice('')
    try {
      const result = await api('/api/admin/company-assignments', {
        method: 'POST', body: JSON.stringify({ userId: Number(userId), companyId: Number(companyId) }),
      })
      setNotice(result.message)
    } catch (err) { setError(err.message) }
  }
  return <section className="workspace-section">
    <h2>Company assignments</h2>
    <p>Assign an employer to a company first, then assign its recruiters to that company.</p>
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    <form className="profile-form" onSubmit={save}>
      <div><label htmlFor="assignment-user">Employer or recruiter</label>
        <select id="assignment-user" value={userId} onChange={(event) => setUserId(event.target.value)} required>
          <option value="">Select user</option>
          {users.filter((user) => ['EMPLOYER', 'RECRUITER'].includes(user.role_name)).map((user) =>
            <option key={user.user_id} value={user.user_id}>{user.full_name} · {user.role_name}</option>)}
        </select>
      </div>
      <div><label htmlFor="assignment-company">Company</label>
        <select id="assignment-company" value={companyId} onChange={(event) => setCompanyId(event.target.value)} required>
          <option value="">Select company</option>
          {companies.map((company) => <option key={company.company_id} value={company.company_id}>{company.company_name}</option>)}
        </select>
      </div>
      <button className="primary-button" type="submit">Save assignment</button>
    </form>
  </section>
}
