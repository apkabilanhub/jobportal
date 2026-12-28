import { useEffect, useState } from 'react'
import { buildApplicationProgress } from '../portalFeatures.js'

const formatDate = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short' })
}
const statusLabel = (status) => String(status).toLowerCase().replace(/^./, (letter) => letter.toUpperCase())

export function CompanyExtras({ companyId }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/companies/${companyId}`, { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error(); return response.json() })
      .then(setData).catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => controller.abort()
  }, [companyId])
  if (error) return <p role="alert">Additional company information is unavailable.</p>
  if (!data || data.company_id !== companyId) return <p role="status">Loading company information…</p>
  return (
    <div className="feature-grid">
      <section className="feature-panel">
        <h2>Office locations</h2>
        {data.locations.length ? <ul>{data.locations.map((loc, i) => <li key={i}>{[loc.city, loc.state, loc.country].filter(Boolean).join(', ')}</li>)}</ul> : <p>No offices listed.</p>}
      </section>
      <section className="feature-panel">
        <h2>Open roles by type</h2>
        {data.jobTypes.length ? <ul>{data.jobTypes.map((item) => <li key={item.job_type}>{item.job_type} · {item.count}</li>)}</ul> : <p>No open roles.</p>}
      </section>
    </div>
  )
}

export function ApplicationTimeline({ applicationId, api }) {
  const [open, setOpen] = useState(false)
  const [events, setEvents] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  async function toggle() {
    if (open) { setOpen(false); return }
    setOpen(true)
    setLoading(true)
    setError('')
    try { setEvents(await api(`/api/applications/${applicationId}/timeline`)) }
    catch (err) { setError(err.message || 'Could not load timeline') }
    finally { setLoading(false) }
  }
  return (
    <div className="timeline-block">
      <button type="button" className="secondary-button" aria-expanded={open} onClick={toggle}>
        {open ? 'Hide timeline' : 'View timeline'}
      </button>
      {open && <div aria-live="polite">
        {loading && <p>Loading timeline…</p>}
        {error && <p role="alert">{error}</p>}
    {!loading && !error && events && <ApplicationTracking events={events} />}
      </div>}
    </div>
  )
}

export function ApplicationTracking({ events }) {
  const progress = buildApplicationProgress(events)
  const currentEvent = events.at(-1)
  return (
    <section className={`application-tracking ${progress.closed ? 'is-closed' : ''}`} aria-label="Application status tracking">
      <div className="tracking-summary">
        <div><span className="tracking-kicker">Current status</span><strong>{statusLabel(progress.current)}</strong></div>
        <p>{progress.closed ? 'This application has been closed.' : `${progress.stages[progress.currentIndex].detail}.`}</p>
      </div>
      <ol className="tracking-progress" aria-label="Application progress">
        {progress.stages.map((stage, index) => <li key={stage.label}
          className={index < progress.currentIndex ? 'is-complete' : index === progress.currentIndex ? 'is-current' : ''}
          aria-current={index === progress.currentIndex ? 'step' : undefined}>
          <span className="tracking-marker" aria-hidden="true">{index < progress.currentIndex ? '✓' : index + 1}</span>
          <span className="tracking-stage-label">{stage.label}</span>
        </li>)}
      </ol>
      <details className="tracking-details">
        <summary>Tracking details <span>{events.length} update{events.length === 1 ? '' : 's'}</span></summary>
        <ol className="tracking-event-list">
          {[...events].reverse().map((event, index) => <li key={`${event.status}-${event.at}-${index}`}>
            <span className="tracking-event-dot" aria-hidden="true" />
            <div><strong>{statusLabel(event.status)}</strong><time dateTime={event.at}>{formatDate(event.at)}</time></div>
          </li>)}
        </ol>
        {currentEvent && <p className="tracking-latest">Latest update · {statusLabel(currentEvent.status)}</p>}
      </details>
    </section>
  )
}

export function RecruiterDashboard({ api, onPipeline, employer = false, applications = [], refreshVersion = 0 }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [jobStatus, setJobStatus] = useState('ALL')
  const [jobPage, setJobPage] = useState(0)
  useEffect(() => {
    let active = true
    api(employer ? '/api/employer/dashboard' : '/api/recruiter/dashboard').then((result) => {
      if (!Array.isArray(result.jobs) || !Array.isArray(result.statuses)) throw new Error('Unexpected dashboard response')
      if (active) { setData(result); setError('') }
    })
      .catch((err) => { if (active) setError(err.message || 'Could not load dashboard') })
    return () => { active = false }
  }, [api, attempt, employer, refreshVersion])
  useEffect(() => {
    const refresh = () => { if (document.visibilityState !== 'hidden') setAttempt((n) => n + 1) }
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', refresh) }
  }, [])
  const heading = employer ? 'Employer dashboard' : 'Recruiter dashboard'
  if (error && !data) return <section className="workspace"><h1>{heading}</h1><p role="alert">{error}</p>
    <button className="secondary-button" onClick={() => { setError(''); setAttempt((n) => n + 1) }}>Retry</button></section>
  if (!data) return <section className="workspace" role="status">Loading recruiter dashboard…</section>
  const total = data.statuses.reduce((sum, row) => sum + Number(row.count), 0)
  const open = data.jobs.filter((job) => job.availability_status === 'OPEN').length
  const offers = data.statuses.filter((row) => ['OFFERED', 'SELECTED'].includes(row.status))
    .reduce((sum, row) => sum + Number(row.count), 0)
  const visibleJobs = data.jobs.filter((job) => (jobStatus === 'ALL' || job.availability_status === jobStatus)
    && `${job.job_title} ${job.company_name}`.toLowerCase().includes(query.trim().toLowerCase()))
  const page = Math.min(jobPage, Math.max(0, Math.ceil(visibleJobs.length / 20) - 1))
  const organisations = Object.values(data.jobs.reduce((groups, job) => {
    const key = job.company_name || 'Unassigned company'
    groups[key] ||= { name: key, open: 0, applications: 0 }
    if (job.availability_status === 'OPEN') groups[key].open += 1
    groups[key].applications += Number(job.applications || 0)
    return groups
  }, {}))
  return (
    <section className="workspace" aria-labelledby="recruiter-dashboard-heading">
      <header className="dashboard-heading"><div><p className="eyebrow">{employer ? 'Organisation workspace' : 'Recruitment workspace'}</p><h1 id="recruiter-dashboard-heading">{heading}</h1>
        <p>{employer ? 'Review hiring activity across your organisation.' : 'Review incoming candidates and manage your assigned hiring work.'}</p></div>
        <button className="secondary-button" type="button" onClick={() => setAttempt((n) => n + 1)}>Refresh dashboard</button></header>
      <div className="feature-grid">
        <div className="feature-panel"><strong>{open}</strong><p>{employer ? 'Open organisation roles' : 'Open assigned jobs'}</p></div>
        <div className="feature-panel"><strong>{total}</strong><p>Applications received</p></div>
        <div className="feature-panel"><strong>{data.statuses.find((s) => s.status === 'INTERVIEW')?.count || 0}</strong><p>At interview stage</p></div>
        <div className="feature-panel"><strong>{offers}</strong><p>Offers and selections</p></div>
      </div>
      {error && <p role="status">Dashboard refresh failed. Showing the last available results.</p>}
      {employer && <section className="feature-panel"><h2>Organisation hiring overview</h2>
        <p>Hiring activity by company in your organisation.</p>
        <div className="feature-grid">{organisations.map((org) => <article className="feature-panel" key={org.name}>
          <h3>{org.name}</h3><p>{org.open} open roles</p><strong>{org.applications} applications</strong>
        </article>)}</div>
        {!organisations.length && <p>No organisation roles yet.</p>}
      </section>}
      {!employer && <section className="feature-panel"><h2>Recent applicants</h2>
        <p>Applications for your assigned jobs and demo inbox.</p>
        <ul className="assigned-jobs">{applications.slice(0, 8).map((application) => <li key={application.application_id}>
          <strong>{application.first_name} {application.last_name}</strong>
          <span>{application.job_title} · {application.company_name}</span>
          {Boolean(application.demo_routed) && <span className="status-badge">Demo inbox</span>}
          <span className="status-badge">{statusLabel(application.status)}</span>
          <button className="text-button" type="button" onClick={() => onPipeline(application.job_id)}>View applications</button>
        </li>)}</ul>
        {!applications.length && <p>No applications received yet.</p>}
      </section>}
      <section className="feature-panel"><h2>Application stages</h2>
        {data.statuses.map((row) => <div className="stage-row" key={row.status}>
          <span>{statusLabel(row.status)}</span><progress aria-label={`${statusLabel(row.status)} applications`} value={Number(row.count)} max={total || 1} /><strong>{row.count}</strong>
        </div>)}
        {!total && <p>No applications for your assigned jobs yet.</p>}
      </section>
      <section className="feature-panel"><h2>{employer ? 'Organisation jobs' : 'Assigned jobs'}</h2>
        <div className="pipeline-filters">
          <div><label htmlFor="assigned-job-search">Search jobs</label><input id="assigned-job-search" value={query} onChange={(event) => { setQuery(event.target.value); setJobPage(0) }} /></div>
          <div><label htmlFor="assigned-job-status">Availability</label><select id="assigned-job-status" value={jobStatus} onChange={(event) => { setJobStatus(event.target.value); setJobPage(0) }}>
            <option value="ALL">All jobs</option><option value="OPEN">Open</option><option value="CLOSED">Closed</option>
          </select></div>
        </div>
        <ul className="assigned-jobs">{visibleJobs.slice(page * 20, page * 20 + 20).map((job) => <li key={job.job_id}>
          <span>{job.job_title} · {job.company_name}</span><span className="status-badge">{job.availability_status}</span><strong>{job.applications} applications</strong>
          <button className="text-button" type="button" onClick={() => onPipeline(job.job_id)}>View applications</button>
        </li>)}</ul>
        {!data.jobs.length && <p>No jobs assigned yet.</p>}
        {!!data.jobs.length && !visibleJobs.length && <p>No assigned jobs match these filters.</p>}
        {visibleJobs.length > 20 && <div className="application-actions">
          <button className="secondary-button" disabled={page === 0} onClick={() => setJobPage(page - 1)}>Previous</button>
          <span>Page {page + 1} of {Math.ceil(visibleJobs.length / 20)}</span>
          <button className="secondary-button" disabled={(page + 1) * 20 >= visibleJobs.length} onClick={() => setJobPage(page + 1)}>Next</button>
        </div>}
        <button className="secondary-button" type="button" onClick={() => onPipeline()}>Open application pipeline</button>
      </section>
    </section>
  )
}

export function CareerRoadmap({ api, candidateId, onExploreRole }) {
  const [jobs, setJobs] = useState([])
  const [roleTitle, setRoleTitle] = useState('')
  const [roadmap, setRoadmap] = useState(null)
  const [error, setError] = useState('')
  const [jobsError, setJobsError] = useState('')
  const [jobsAttempt, setJobsAttempt] = useState(0)
  const [jobsLoading, setJobsLoading] = useState(true)
  const [loading, setLoading] = useState(false)
  const [completed, setCompleted] = useState([])
  const roles = [...new Map(jobs
    .filter((job) => String(job.job_title || '').trim())
    .map((job) => [String(job.job_title).trim().toLocaleLowerCase('en'), String(job.job_title).trim()]))
    .values()].sort((left, right) => left.localeCompare(right, 'en', { sensitivity: 'base' }))

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/jobs', { signal: controller.signal })
      .then((response) => { if (!response.ok) throw new Error(); return response.json() })
      .then((result) => setJobs(Array.isArray(result) ? result : []))
      .catch(() => { if (!controller.signal.aborted) setJobsError('Could not load target roles. Try again in a moment.') })
      .finally(() => { if (!controller.signal.aborted) setJobsLoading(false) })
    return () => controller.abort()
  }, [jobsAttempt])

  async function generate(event) {
    event.preventDefault()
    if (!roleTitle) return
    setLoading(true)
    setError('')
    setRoadmap(null)
    try {
      const result = await api(`/api/career-roadmap?role=${encodeURIComponent(roleTitle)}`)
      let saved = []
      try { saved = JSON.parse(localStorage.getItem(`talentra-roadmap-${candidateId}-${roleTitle.toLocaleLowerCase('en')}`)) || [] } catch { /* no saved progress */ }
      setCompleted(Array.isArray(saved) ? saved.filter(Number.isInteger) : [])
      setRoadmap(result)
    } catch (err) {
      setError(err.message || 'Could not generate your roadmap')
    } finally {
      setLoading(false)
    }
  }

  function toggleStep(index) {
    const next = completed.includes(index) ? completed.filter((item) => item !== index) : [...completed, index]
    setCompleted(next)
    try { localStorage.setItem(`talentra-roadmap-${candidateId}-${roleTitle.toLocaleLowerCase('en')}`, JSON.stringify(next)) } catch { /* progress stays in this session */ }
  }

  const steps = roadmap?.steps || []
  const completeCount = steps.filter((_step, index) => completed.includes(index)).length
  const completionPercent = steps.length ? Math.round((completeCount / steps.length) * 100) : 0
  const skillCount = roadmap ? roadmap.matched.length + roadmap.missing.length : 0
  const readiness = skillCount ? Math.round((roadmap.matched.length / skillCount) * 100) : null
  const phases = [
    { id: 'understand', number: '01', title: 'Understand your target', description: 'Start with the requirements of the role.' },
    { id: 'build', number: '02', title: 'Build the missing skills', description: 'Turn each skill gap into a focused practice task.' },
    { id: 'prove', number: '03', title: 'Show what you can do', description: 'Create evidence that makes your skills easy to assess.' },
    { id: 'apply', number: '04', title: 'Get application-ready', description: 'Bring your experience and evidence together.' },
  ].map((phase) => ({ ...phase, steps: steps.map((step, index) => ({ ...step, index })).filter((step) => step.phase === phase.id) }))
    .filter((phase) => phase.steps.length)

  return (
    <section className="workspace career-roadmap" aria-labelledby="roadmap-heading">
      <header className="roadmap-page-heading">
        <div>
          <p className="eyebrow">Career planning</p>
          <h1 id="roadmap-heading">Make your next move clear</h1>
          <p>Choose a role and get a practical plan based on its skill requirements and your profile.</p>
        </div>
        <span className="roadmap-heading-badge"><span aria-hidden="true">✦</span> Your personal plan</span>
      </header>

      <section className="roadmap-builder" aria-labelledby="roadmap-builder-heading">
        <div className="roadmap-builder-intro">
          <span className="roadmap-builder-number" aria-hidden="true">01</span>
          <div>
            <h2 id="roadmap-builder-heading">Choose your target role</h2>
            <p>Your plan is based on the role’s skills across open listings, so it stays focused on the work.</p>
          </div>
        </div>
        <form className="roadmap-builder-form" onSubmit={generate}>
          <div>
            <label htmlFor="roadmap-job">Target job</label>
            <select id="roadmap-job" value={roleTitle} required disabled={jobsLoading || loading || !roles.length}
              aria-describedby="roadmap-job-hint"
              onChange={(event) => { setRoleTitle(event.target.value); setRoadmap(null); setCompleted([]); setError('') }}>
              <option value="">{jobsLoading ? 'Loading roles…' : roles.length ? 'Select a role' : 'No open roles available'}</option>
              {roles.map((role) => <option key={role} value={role}>{role}</option>)}
            </select>
            <small id="roadmap-job-hint">Pick the kind of work you want to grow into. The plan follows shared role requirements.</small>
          </div>
          <button className="primary-button roadmap-build-button" type="submit" disabled={!roleTitle || loading}>
            {loading ? 'Building your plan…' : 'Build my roadmap'}
            {!loading && <span aria-hidden="true">→</span>}
          </button>
        </form>
      </section>

      {error && <p className="roadmap-error" role="alert">{error}</p>}
      {jobsError && <p className="roadmap-error" role="alert">{jobsError} <button className="roadmap-retry-button" type="button" onClick={() => { setJobsError(''); setJobsLoading(true); setJobsAttempt((attempt) => attempt + 1) }}>Retry</button></p>}

      {loading && <div className="roadmap-loading" role="status" aria-live="polite">
        <span className="roadmap-loading-mark" aria-hidden="true">✦</span>
        <div><strong>Putting your plan together</strong><p>Matching your profile to the role’s skill requirements…</p></div>
      </div>}

      {!roadmap && !loading && !jobsLoading && !jobsError && jobs.length > 0 && (
        <section className="roadmap-start-panel" aria-label="How your roadmap works">
          <div className="roadmap-start-copy">
            <span className="roadmap-start-icon" aria-hidden="true">↗</span>
            <div><p className="eyebrow">A plan you can act on</p><h2>From where you are to where you want to be</h2>
            <p>Your roadmap separates what you already bring from role-wide skill gaps, then turns those gaps into steps you can track.</p></div>
          </div>
          <div className="roadmap-how-grid">
            <article><span>01</span><strong>Pick a role</strong><p>Choose an open role that fits your direction.</p></article>
            <article><span>02</span><strong>See your match</strong><p>Review skills already in your profile and the gaps.</p></article>
            <article><span>03</span><strong>Track each step</strong><p>Check off practice and application tasks as you finish.</p></article>
          </div>
        </section>
      )}

      {!jobsLoading && !jobsError && !jobs.length && !loading && (
        <section className="roadmap-empty" aria-labelledby="roadmap-no-jobs">
          <span aria-hidden="true">⌕</span><h2 id="roadmap-no-jobs">No target roles available right now</h2>
          <p>When open roles are available, you can build a plan around their listed skills.</p>
        </section>
      )}

      {roadmap && (
        <div className="roadmap-results">
          <div className="roadmap-target-row">
            <section className="roadmap-target-card" aria-labelledby="roadmap-target-title">
              <div className="roadmap-target-topline"><span className="roadmap-target-label">YOUR TARGET ROLE</span><span className="roadmap-target-status"><i aria-hidden="true" /> Roadmap ready</span></div>
              <h2 id="roadmap-target-title">{roadmap.job.job_title}</h2>
              <p className="roadmap-target-subtitle">{Number(roadmap.job.open_role_count) > 0
                ? `Built from skills across ${roadmap.job.open_role_count} open listing${Number(roadmap.job.open_role_count) === 1 ? '' : 's'} for this role`
                : 'Built from the skills listed for this role'}</p>
              <div className="roadmap-target-bottom">
                <span>{roadmap.missing.length ? `${roadmap.missing.length} skill gap${roadmap.missing.length === 1 ? '' : 's'} to work on` : 'No listed skill gaps'}</span>
                {onExploreRole && <button className="roadmap-job-link" type="button" onClick={() => onExploreRole(roadmap.job.job_title)}>See jobs for this role <span aria-hidden="true">↗</span></button>}
              </div>
            </section>
            <section className="roadmap-readiness-card" aria-label="Skill match summary">
              <div className="roadmap-readiness-heading"><span>Profile skill match</span><span className="roadmap-readiness-icon" aria-hidden="true">◉</span></div>
              {readiness === null ? <><strong className="roadmap-readiness-score">—</strong><p>This role has no listed skills to compare yet.</p></> : <>
                <strong className="roadmap-readiness-score">{readiness}<small>%</small></strong>
                <progress aria-label="Profile skill match" max="100" value={readiness}>{readiness}%</progress>
                <p>{roadmap.matched.length} of {skillCount} listed skills in your profile</p>
              </>}
            </section>
          </div>

          <div className="roadmap-skill-grid">
            <section className="roadmap-skill-card roadmap-skills-strength" aria-labelledby="roadmap-strengths-heading">
              <div className="roadmap-skill-card-heading"><span className="roadmap-skill-icon" aria-hidden="true">✓</span><div><h3 id="roadmap-strengths-heading">Skills you already have</h3><p>Make these easy to spot in your resume and examples.</p></div><strong>{roadmap.matched.length}</strong></div>
              <div className="roadmap-skill-chips">{roadmap.matched.map((skill) => <span key={skill}>{skill}</span>)}</div>
              {!roadmap.matched.length && <p className="roadmap-skill-empty">Add your current skills to your profile to see what already matches.</p>}
            </section>
            <section className="roadmap-skill-card roadmap-skills-growth" aria-labelledby="roadmap-gaps-heading">
              <div className="roadmap-skill-card-heading"><span className="roadmap-skill-icon" aria-hidden="true">↗</span><div><h3 id="roadmap-gaps-heading">Skills to build</h3><p>Use the action plan below to work through these gaps.</p></div><strong>{roadmap.missing.length}</strong></div>
              <div className="roadmap-skill-chips">{roadmap.missing.map((skill) => <span key={skill}>{skill}</span>)}</div>
              {!roadmap.missing.length && <p className="roadmap-skill-empty">Your listed skills match this role. Focus on showing your results clearly.</p>}
            </section>
          </div>

          <section className="roadmap-plan" aria-labelledby="roadmap-plan-heading">
            <div className="roadmap-plan-heading">
              <div><p className="eyebrow">YOUR ACTION PLAN</p><h2 id="roadmap-plan-heading">A clear path, one step at a time</h2><p>Progress is saved on this device for this role.</p></div>
              <div className="roadmap-progress-count"><strong>{completeCount}<span>/{steps.length}</span></strong><small>steps complete</small></div>
            </div>
            <div className="roadmap-progress-bar">
              <progress aria-label="Roadmap completion" max={steps.length || 1} value={completeCount}>{completionPercent}%</progress>
              <span>{completionPercent}%</span>
            </div>
            <div className="roadmap-phase-list">
              {phases.map((phase) => <section className="roadmap-phase" key={phase.id} aria-labelledby={`roadmap-phase-${phase.id}`}>
                <div className="roadmap-phase-marker" aria-hidden="true">{phase.number}</div>
                <div className="roadmap-phase-body">
                  <div className="roadmap-phase-heading"><div><h3 id={`roadmap-phase-${phase.id}`}>{phase.title}</h3><p>{phase.description}</p></div><span>{phase.steps.filter((step) => completed.includes(step.index)).length}/{phase.steps.length}</span></div>
                  <ol className="roadmap-action-list">
                    {phase.steps.map((step) => <li className={`roadmap-action ${completed.includes(step.index) ? 'is-complete' : ''}`} key={`${step.title}-${step.index}`}>
                      <input id={`roadmap-step-${step.index}`} type="checkbox" checked={completed.includes(step.index)} onChange={() => toggleStep(step.index)} />
                      <label htmlFor={`roadmap-step-${step.index}`}><strong>{step.title}</strong><span>{step.detail}</span></label>
                    </li>)}
                  </ol>
                </div>
              </section>)}
            </div>
            {roadmap.missing.length > 5 && <p className="roadmap-limit-note">This plan starts with the first five listed skill gaps. The full gap list is shown above.</p>}
            {completeCount === steps.length && steps.length > 0 && <div className="roadmap-complete-banner" role="status"><span aria-hidden="true">✓</span><div><strong>Your plan is complete</strong><p>Review your progress and take the next step toward this role.</p></div>{onExploreRole && <button type="button" onClick={() => onExploreRole(roadmap.job.job_title)}>See jobs for this role</button>}</div>}
          </section>
        </div>
      )}
    </section>
  )
}
