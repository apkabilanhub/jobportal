import { useCallback, useEffect, useRef, useState } from 'react'

const demoAccounts = [
  { label: 'Candidate', email: 'candidate1@example.com' },
  { label: 'Employer', email: 'employer1@example.com' },
  { label: 'Recruiter', email: 'recruiter1@example.com' },
  { label: 'Admin', email: 'admin1@example.com' },
]

const formatSalary = (value) => value ? `₹${Math.round(Number(value) / 100000)}L` : 'Not disclosed'

function App() {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem('jobPortalSession')) || null } catch { return null }
  })
  const [view, setView] = useState('jobs')
  const [jobs, setJobs] = useState([])
  const [companies, setCompanies] = useState([])
  const [gigs, setGigs] = useState([])
  const [applications, setApplications] = useState([])
  const [matches, setMatches] = useState([])
  const [savedJobs, setSavedJobs] = useState([])
  const [candidates, setCandidates] = useState([])
  const [messages, setMessages] = useState([])
  const [profile, setProfile] = useState({})
  const [resumeData, setResumeData] = useState({ profile: {}, resumes: [] })
  const [admin, setAdmin] = useState({ stats: {}, roles: [] })
  const [stats, setStats] = useState({ openJobs: 0, applications: 0, candidates: 0, companies: 0 })
  const [filters, setFilters] = useState({ q: '', location: '', type: '', company: '', minExperience: '', minSalary: '', maxSalary: '' })
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [activeJob, setActiveJob] = useState(null)
  const [applicationJob, setApplicationJob] = useState(null)
  const [showAuth, setShowAuth] = useState(false)
  const [authMode, setAuthMode] = useState('login')
  const [menuOpen, setMenuOpen] = useState(false)
  const closeRef = useRef(null)
  const mainRef = useRef(null)

  const api = useCallback(async (path, options = {}) => {
    const response = await fetch(path, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        ...options.headers,
      },
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.error || 'Request failed')
    return data
  }, [session])

  const loadPublic = useCallback(async () => {
    setLoading(true)
    try {
      const [jobData, companyData, gigData, statsData] = await Promise.all([
        fetch('/api/jobs').then((r) => r.json()),
        fetch('/api/companies').then((r) => r.json()),
        fetch('/api/gigs').then((r) => r.json()),
        fetch('/api/stats').then((r) => r.json()),
      ])
      setJobs(jobData)
      setCompanies(companyData)
      setGigs(gigData)
      setStats(statsData)
    } catch {
      setMessage('Unable to connect to Job Portal')
    } finally {
      setLoading(false)
    }
  }, [])

  const loadWorkspace = useCallback(async () => {
    if (!session) return
    try {
      const role = session.user.roleName
      const applicationData = await api('/api/applications')
      setApplications(applicationData)

      if (role === 'CANDIDATE') {
        const [matchData, profileData, resume, saved, notificationData] = await Promise.all([
          api(`/api/candidates/${session.user.candidateId}/matches`),
          api('/api/profile'),
          api('/api/resume'),
          api('/api/saved'),
          api('/api/notifications'),
        ])
        setMatches(matchData)
        setProfile(profileData)
        setResumeData(resume)
        setSavedJobs(saved)
        setMessages(notificationData)
      } else if (role === 'EMPLOYER' || role === 'RECRUITER') {
        setCandidates(await api('/api/candidates'))
        setMessages(await api('/api/notifications'))
      } else if (role === 'ADMIN') {
        setAdmin(await api('/api/admin/overview'))
        setCandidates(await api('/api/candidates'))
      }
    } catch (error) {
      setMessage(error.message)
    }
  }, [api, session])

  useEffect(() => { void Promise.resolve().then(loadPublic) }, [loadPublic])
  useEffect(() => { void Promise.resolve().then(loadWorkspace) }, [loadWorkspace])

  useEffect(() => {
    mainRef.current?.focus()
  }, [view])

  useEffect(() => {
    if (!activeJob && !applicationJob && !showAuth) return undefined
    const previous = document.activeElement
    closeRef.current?.focus()
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        setActiveJob(null)
        setApplicationJob(null)
        setShowAuth(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      previous?.focus()
    }
  }, [activeJob, applicationJob, showAuth])

  async function runSearch(event) {
    event.preventDefault()
    setLoading(true)
    const params = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => {
      if (String(value).trim()) params.set(key, String(value).trim())
    })
    try {
      const response = await fetch(`/api/jobs?${params}`)
      if (!response.ok) throw new Error('Search service is unavailable')
      const results = await response.json()
      setJobs(results)
      setMessage(`${results.length} job${results.length === 1 ? '' : 's'} found`)
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  function saveSession(payload) {
    const next = { token: payload.token, refreshToken: payload.refreshToken || null, user: payload.user }
    localStorage.setItem('jobPortalSession', JSON.stringify(next))
    setSession(next)
    setShowAuth(false)
    setMessage(`Welcome, ${payload.user.fullName}`)
  }

  async function authenticate(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      const payload = await api(`/api/auth/${authMode}`, {
        method: 'POST',
        body: JSON.stringify({
          email: String(form.get('email') || ''),
          password: String(form.get('password') || ''),
          fullName: String(form.get('fullName') || ''),
          city: String(form.get('city') || ''),
          roleName: String(form.get('roleName') || 'CANDIDATE'),
        }),
      })
      saveSession(payload)
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function demoLogin(account) {
    try {
      saveSession(await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: account.email, password: 'Talentra123!' }),
      }))
    } catch (error) {
      setMessage(error.message)
    }
  }

  function logout() {
    if (session?.token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({ refreshToken: session.refreshToken }),
      }).catch(() => null)
    }
    localStorage.removeItem('jobPortalSession')
    setSession(null)
    setView('jobs')
    setMenuOpen(false)
    setMessage('Signed out')
  }

  function openApplication(job) {
    if (!session) {
      setAuthMode('login')
      setShowAuth(true)
      setMessage('Sign in as a candidate to apply')
      return
    }
    if (session.user.roleName !== 'CANDIDATE') {
      setMessage('Application submission is available only to candidate accounts')
      return
    }
    setActiveJob(null)
    setApplicationJob(job)
  }

  async function submitApplication(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const coverLetter = String(form.get('coverLetter') || '').trim()
    if (coverLetter.length < 20) {
      setMessage('Cover note must contain at least 20 characters')
      event.currentTarget.elements.coverLetter?.focus()
      return
    }
    try {
      const result = await api('/api/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: applicationJob.job_id,
          resumeUrl: form.get('resumeUrl'),
          coverLetter,
          consent: form.get('consent') === 'on',
        }),
      })
      setMessage(result.message)
      setApplicationJob(null)
      await loadWorkspace()
      await loadPublic()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function toggleSaved(jobId) {
    if (!session || session.user.roleName !== 'CANDIDATE') {
      setShowAuth(true)
      setMessage('Sign in to save jobs')
      return
    }
    const exists = savedJobs.some((job) => job.job_id === jobId)
    try {
      await api(exists ? `/api/saved/${jobId}` : '/api/saved', {
        method: exists ? 'DELETE' : 'POST',
        body: exists ? undefined : JSON.stringify({ jobId }),
      })
      setSavedJobs((current) => exists ? current.filter((job) => job.job_id !== jobId) : [...current, jobs.find((job) => job.job_id === jobId)].filter(Boolean))
      setMessage(exists ? 'Job removed from saved jobs' : 'Job saved')
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function updateProfile(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      setMessage((await api('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          city: form.get('city'),
          highestQualification: form.get('highestQualification'),
          totalExperience: form.get('totalExperience'),
          currentJobTitle: form.get('currentJobTitle'),
          expectedSalary: form.get('expectedSalary'),
        }),
      })).message)
      await loadWorkspace()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function saveResume(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      setMessage((await api('/api/resume', {
        method: 'POST',
        body: JSON.stringify({
          title: form.get('title'),
          language: form.get('language'),
          url: form.get('url'),
        }),
      })).message)
      await loadWorkspace()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function uploadResume(event) {
    event.preventDefault()
    const file = event.currentTarget.elements.resumeFile.files[0]
    if (!file) {
      setMessage('Choose a PDF, DOC, or DOCX resume file')
      return
    }
    const form = new FormData()
    form.set('resume', file)
    try {
      const response = await fetch('/api/resume/upload', {
        method: 'POST',
        headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
        body: form,
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Resume upload failed')
      setMessage(result.message)
      event.currentTarget.reset()
      await loadWorkspace()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function updateStatus(applicationId, status) {
    try {
      setMessage((await api(`/api/applications/${applicationId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })).message)
      await loadWorkspace()
    } catch (error) {
      setMessage(error.message)
    }
  }

  async function withdrawApplication(applicationId) {
    try {
      setMessage((await api(`/api/applications/${applicationId}/withdraw`, { method: 'PATCH' })).message)
      await loadWorkspace()
    } catch (error) {
      setMessage(error.message)
    }
  }

  const role = session?.user.roleName
  const savedIds = new Set(savedJobs.map((job) => job.job_id))

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="topbar">
        <button className="brand" type="button" onClick={() => setView('jobs')} aria-label="Go to Job Portal home">
          <span className="brand-mark" aria-hidden="true">J</span><span>Job Portal</span>
        </button>
        <nav className="desktop-nav" aria-label="Primary navigation">
          <button className={view === 'jobs' ? 'active' : ''} type="button" onClick={() => setView('jobs')}>Jobs</button>
          <button className={view === 'companies' ? 'active' : ''} type="button" onClick={() => setView('companies')}>Companies</button>
          <button className={view === 'gigs' ? 'active' : ''} type="button" onClick={() => setView('gigs')}>Gigs</button>
          {role === 'CANDIDATE' && (
            <>
              <button className={view === 'applications' ? 'active' : ''} type="button" onClick={() => setView('applications')}>Applications</button>
              <button className={view === 'saved' ? 'active' : ''} type="button" onClick={() => setView('saved')}>Saved</button>
            </>
          )}
          {(role === 'EMPLOYER' || role === 'RECRUITER' || role === 'ADMIN') && (
            <button className={view === 'pipeline' ? 'active' : ''} type="button" onClick={() => setView('pipeline')}>Pipeline</button>
          )}
          {role === 'ADMIN' && (
            <button className={view === 'admin' ? 'active' : ''} type="button" onClick={() => setView('admin')}>Admin</button>
          )}
        </nav>
        <div className="top-actions">
          {session ? (
            <div className="account-wrap">
              <button className="account-button" type="button" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen((open) => !open)}>
                <span className="avatar" aria-hidden="true">{session.user.fullName.split(' ').map((part) => part[0]).join('').slice(0, 2)}</span>
                <span>{session.user.fullName}</span>
              </button>
              {menuOpen && (
                <div className="account-menu" role="menu">
                  {role === 'CANDIDATE' && (
                    <>
                      <button role="menuitem" type="button" onClick={() => { setView('profile'); setMenuOpen(false) }}>Profile</button>
                      <button role="menuitem" type="button" onClick={() => { setView('resume'); setMenuOpen(false) }}>Resume</button>
                      <button role="menuitem" type="button" onClick={() => { setView('messages'); setMenuOpen(false) }}>Messages</button>
                    </>
                  )}
                  <button role="menuitem" type="button" onClick={logout}>Sign out</button>
                </div>
              )}
            </div>
          ) : (
            <button className="login-button" type="button" onClick={() => setShowAuth(true)}>Sign in</button>
          )}
        </div>
      </header>

      <main id="main-content" ref={mainRef} tabIndex="-1">
        <div className="status-line" role="status" aria-live="polite">{message}</div>

        {view === 'jobs' && (
          <>
            <section className="hero" aria-labelledby="jobs-page-title">
              <div className="hero-copy">
                <p className="eyebrow">Find your next opportunity</p>
                <h1 id="jobs-page-title">Work that matches your ambition.</h1>
              </div>
              <form className="search-form" role="search" onSubmit={runSearch}>
                <div className="search-field">
                  <label htmlFor="job-search">Job title or skill</label>
                  <input id="job-search" type="search" value={filters.q} placeholder="Engineer, SQL, Designer..." onChange={(event) => setFilters({ ...filters, q: event.target.value })} />
                </div>
                <div className="search-field">
                  <label htmlFor="location-search">Location</label>
                  <input id="location-search" type="search" value={filters.location} placeholder="Chennai, Bengaluru..." onChange={(event) => setFilters({ ...filters, location: event.target.value })} />
                </div>
                <div className="search-field">
                  <label htmlFor="job-type">Job type</label>
                  <select id="job-type" value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value })}>
                    <option value="">Any type</option><option>Full-time</option><option>Contract</option><option>Hybrid</option><option>Remote</option>
                  </select>
                </div>
                <div className="search-field">
                  <label htmlFor="company-search">Company</label>
                  <input id="company-search" type="search" value={filters.company} placeholder="Nova Systems..." onChange={(event) => setFilters({ ...filters, company: event.target.value })} />
                </div>
                <div className="search-field">
                  <label htmlFor="experience-search">Minimum experience</label>
                  <input id="experience-search" type="number" min="0" value={filters.minExperience} onChange={(event) => setFilters({ ...filters, minExperience: event.target.value })} />
                </div>
                <div className="search-field">
                  <label htmlFor="salary-search">Minimum salary (₹)</label>
                  <input id="salary-search" type="number" min="0" value={filters.minSalary} onChange={(event) => setFilters({ ...filters, minSalary: event.target.value })} />
                </div>
                <button className="search-button" type="submit">Search</button>
              </form>
            </section>

            <section className="stats-strip" aria-label="Job portal overview">
              <div><strong>{stats.openJobs}</strong><span>Open jobs</span></div>
              <div><strong>{stats.companies}</strong><span>Companies</span></div>
              <div><strong>{stats.candidates}</strong><span>Candidates</span></div>
              <div><strong>{stats.applications}</strong><span>Applications</span></div>
            </section>

            <div className="discovery-layout">
              <section aria-labelledby="open-jobs-heading">
                <div className="section-heading"><div><p className="eyebrow">Latest roles</p><h2 id="open-jobs-heading">Open jobs</h2></div><span>{jobs.length} results</span></div>
                {loading ? <p className="empty-state">Loading jobs...</p> : (
                  <div className="job-list">
                    {jobs.map((job) => (
                      <article className="job-card" key={job.job_id}>
                        <div className="company-logo" aria-hidden="true">{job.company_name?.[0] || 'J'}</div>
                        <div className="job-info">
                          <h3>{job.job_title}</h3>
                          <p>{job.company_name} · {job.city || 'Location flexible'}</p>
                          <div className="job-meta"><span>{job.job_type}</span><span>{job.experience_required} yrs</span><span>{formatSalary(job.salary_min)}–{formatSalary(job.salary_max)}</span></div>
                          <div className="skill-list">{(job.skills || '').split(',').filter(Boolean).map((skill) => <span key={skill.trim()}>{skill.trim()}</span>)}</div>
                        </div>
                        <div className="job-actions">
                          <button className={`save-button ${savedIds.has(job.job_id) ? 'saved' : ''}`} type="button" aria-label={savedIds.has(job.job_id) ? `Unsave ${job.job_title}` : `Save ${job.job_title}`} onClick={() => toggleSaved(job.job_id)}>★</button>
                          <button className="details-button" type="button" onClick={() => setActiveJob(job)}>View job</button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {role === 'CANDIDATE' && (
                <aside className="match-panel" aria-labelledby="matches-heading">
                  <p className="eyebrow">Recommended</p><h2 id="matches-heading">Top matches</h2>
                  {matches.slice(0, 5).map((match) => (
                    <button className="match-row" type="button" key={match.job_id} onClick={() => setActiveJob(jobs.find((job) => job.job_id === match.job_id) || { job_id: match.job_id, job_title: match.job_title, company_name: 'Job Portal', salary_min: 0, salary_max: 0 })}>
                      <span>{match.job_title}</span><strong>{Number(match.final_score).toFixed(0)}%</strong>
                    </button>
                  ))}
                  {!matches.length && <p className="empty-state compact">Matches appear after your profile and skills are added.</p>}
                </aside>
              )}
            </div>
          </>
        )}

        {view === 'companies' && (
          <section className="workspace" aria-labelledby="companies-heading">
            <p className="eyebrow">Company directory</p><h1 id="companies-heading">Explore companies</h1>
            <div className="company-grid">
              {companies.map((company) => (
                <article className="company-card" key={company.company_id}>
                  <div className="company-logo large" aria-hidden="true">{company.company_name?.[0]}</div>
                  <h2>{company.company_name}</h2><p>{company.industry}</p><p>{company.city || 'Location flexible'} · Founded {company.founded_year || '—'}</p>
                  <button className="details-button" type="button" onClick={() => {
                    setFilters((current) => ({ ...current, q: company.company_name }))
                    setView('jobs')
                  }}>View {company.open_roles} open jobs</button>
                </article>
              ))}
            </div>
          </section>
        )}

        {view === 'gigs' && (
          <section className="workspace" aria-labelledby="gigs-heading">
            <p className="eyebrow">Project marketplace</p><h1 id="gigs-heading">Gig opportunities</h1>
            <div className="gig-grid">
              {gigs.map((gig) => <article className="gig-card" key={gig.gig_request_id}><span className="gig-status">{gig.status}</span><h2>{gig.title}</h2><p>{new Date(gig.start_at).toLocaleDateString()} – {new Date(gig.end_at).toLocaleDateString()}</p></article>)}
              {!gigs.length && <p className="empty-state">No open gigs are available.</p>}
            </div>
          </section>
        )}

        {role === 'CANDIDATE' && view === 'profile' && (
          <section className="workspace" aria-labelledby="profile-heading">
            <p className="eyebrow">My account</p><h1 id="profile-heading">Profile</h1>
            <form className="profile-form" onSubmit={updateProfile}>
              <div><label htmlFor="profile-city">City</label><input id="profile-city" name="city" autoComplete="address-level2" defaultValue={profile.city || ''} /></div>
              <div><label htmlFor="profile-qualification">Highest qualification</label><input id="profile-qualification" name="highestQualification" defaultValue={profile.highest_qualification || ''} /></div>
              <div><label htmlFor="profile-experience">Experience (years)</label><input id="profile-experience" name="totalExperience" type="number" min="0" step="0.5" defaultValue={profile.total_experience || 0} /></div>
              <div><label htmlFor="profile-title">Current job title</label><input id="profile-title" name="currentJobTitle" defaultValue={profile.current_job_title || ''} /></div>
              <div><label htmlFor="profile-salary">Expected salary (₹)</label><input id="profile-salary" name="expectedSalary" type="number" min="0" defaultValue={profile.expected_salary || 0} /></div>
              <button className="primary-button" type="submit">Save profile</button>
            </form>
          </section>
        )}

        {role === 'CANDIDATE' && view === 'resume' && (
          <section className="workspace" aria-labelledby="resume-heading">
            <p className="eyebrow">Career documents</p><h1 id="resume-heading">Resume</h1>
            <div className="resume-layout">
              <form className="profile-form" onSubmit={uploadResume}>
                <div>
                  <label htmlFor="resume-file">Upload resume file</label>
                  <input id="resume-file" name="resumeFile" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" />
                  <small>PDF, DOC, or DOCX; maximum 5 MB.</small>
                </div>
                <button className="primary-button" type="submit">Upload resume</button>
              </form>
              <form className="profile-form" onSubmit={saveResume}>
                <div><label htmlFor="resume-title">Resume title</label><input id="resume-title" name="title" required defaultValue="My Primary Resume" /></div>
                <div><label htmlFor="resume-language">Language</label><input id="resume-language" name="language" defaultValue="en" /></div>
                <div><label htmlFor="resume-url">Resume link</label><input id="resume-url" name="url" type="url" placeholder="https://..." defaultValue={resumeData.profile.resume_link || ''} /></div>
                <button className="primary-button" type="submit">Save resume</button>
              </form>
              <aside className="resume-list" aria-label="Saved resume versions">
                <h2>Versions</h2>
                {resumeData.resumes.map((resume) => <article key={resume.id}><strong>{resume.resume_title}</strong><span>Version {resume.version_number}</span>{resume.resume_url && <a href={resume.resume_url} target="_blank" rel="noreferrer">Open resume</a>}</article>)}
                {!resumeData.resumes.length && <p className="empty-state compact">No resume versions saved yet.</p>}
              </aside>
            </div>
          </section>
        )}

        {role === 'CANDIDATE' && view === 'applications' && (
          <section className="workspace" aria-labelledby="applications-heading">
            <p className="eyebrow">My activity</p><h1 id="applications-heading">Applications</h1>
            <div className="application-list">
              {applications.map((application) => (
                <article className="application-card" key={application.application_id}>
                  <div><h2>{application.job_title}</h2><p>{application.company_name} · {application.job_type}</p></div>
                  <div className="application-actions"><span className={`status-badge status-${application.status.toLowerCase()}`}>{application.status}</span>{!['WITHDRAWN','COMPLETED','REJECTED'].includes(application.status) && <button className="secondary-button" type="button" onClick={() => withdrawApplication(application.application_id)}>Withdraw</button>}</div>
                </article>
              ))}
              {!applications.length && <p className="empty-state">No applications submitted.</p>}
            </div>
          </section>
        )}

        {role === 'CANDIDATE' && view === 'saved' && (
          <section className="workspace" aria-labelledby="saved-heading">
            <p className="eyebrow">My shortlist</p><h1 id="saved-heading">Saved jobs</h1>
            <div className="job-list">
              {savedJobs.map((job) => <article className="job-card" key={job.job_id}><div className="company-logo" aria-hidden="true">{job.company_name?.[0]}</div><div className="job-info"><h2>{job.job_title}</h2><p>{job.company_name} · {job.city}</p></div><button className="secondary-button" type="button" onClick={() => toggleSaved(job.job_id)}>Remove</button></article>)}
              {!savedJobs.length && <p className="empty-state">No saved jobs yet.</p>}
            </div>
          </section>
        )}

        {role === 'CANDIDATE' && view === 'messages' && (
          <section className="workspace" aria-labelledby="messages-heading">
            <p className="eyebrow">Inbox</p><h1 id="messages-heading">Messages</h1>
            <div className="message-list">{messages.map((item) => <article key={item.notification_id}><h2>{item.title}</h2><p>{item.message}</p></article>)}</div>
            {!messages.length && <p className="empty-state">No messages yet.</p>}
          </section>
        )}

        {(role === 'EMPLOYER' || role === 'RECRUITER' || role === 'ADMIN') && view === 'pipeline' && (
          <section className="workspace" aria-labelledby="pipeline-heading">
            <p className="eyebrow">Recruitment workspace</p><h1 id="pipeline-heading">Application pipeline</h1>
            <div className="table-wrap" tabIndex="0" role="region" aria-label="Application pipeline table">
              <table>
                <caption className="sr-only">Candidate application pipeline</caption>
                <thead><tr><th scope="col">Candidate</th><th scope="col">Job</th><th scope="col">Company</th><th scope="col">Status</th><th scope="col">Update</th></tr></thead>
                <tbody>{applications.map((application) => (
                  <tr key={application.application_id}>
                    <th scope="row">{application.first_name} {application.last_name}</th><td>{application.job_title}</td><td>{application.company_name}</td>
                    <td><span className={`status-badge status-${application.status.toLowerCase()}`}>{application.status}</span></td>
                    <td><label className="sr-only" htmlFor={`status-${application.application_id}`}>Update status for {application.first_name} {application.last_name}</label><select id={`status-${application.application_id}`} value={application.status} onChange={(event) => updateStatus(application.application_id, event.target.value)}>{['APPLIED','SHORTLISTED','INTERVIEW','OFFERED','SELECTED','REJECTED','WITHDRAWN','COMPLETED'].map((status) => <option key={status}>{status}</option>)}</select></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
            <h2 className="subheading">Candidate directory</h2>
            <div className="candidate-grid">{candidates.map((candidate) => <article className="candidate-card" key={candidate.candidate_id}><div className="candidate-avatar" aria-hidden="true">{candidate.first_name[0]}{candidate.last_name[0]}</div><div><h3>{candidate.first_name} {candidate.last_name}</h3><p>{candidate.current_job_title || 'Candidate'} · {candidate.city}</p><p>{candidate.highest_qualification || 'Qualification not provided'} · {candidate.total_experience} yrs</p></div></article>)}</div>
          </section>
        )}

        {role === 'ADMIN' && view === 'admin' && (
          <section className="workspace" aria-labelledby="admin-heading">
            <p className="eyebrow">System administration</p><h1 id="admin-heading">Admin overview</h1>
            <div className="stats-strip admin-stats">
              {Object.entries(admin.stats).map(([key, value]) => <div key={key}><strong>{value}</strong><span>{key.replace(/([A-Z])/g, ' $1')}</span></div>)}
            </div>
            <h2 className="subheading">Users by role</h2>
            <div className="role-grid">{admin.roles.map((item) => <article key={item.role_name}><strong>{item.count}</strong><span>{item.role_name}</span></article>)}</div>
          </section>
        )}
      </main>

      {activeJob && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setActiveJob(null)}>
          <section className="modal-panel" role="dialog" aria-modal="true" aria-labelledby="job-modal-title" onMouseDown={(event) => event.stopPropagation()}>
            <button ref={closeRef} className="modal-close" type="button" aria-label="Close job details" onClick={() => setActiveJob(null)}>×</button>
            <p className="eyebrow">{activeJob.company_name}</p><h2 id="job-modal-title">{activeJob.job_title}</h2>
            <p>{activeJob.job_type} · {activeJob.city || 'Location flexible'} · {activeJob.experience_required || 0} yrs experience</p>
            <p className="salary">{formatSalary(activeJob.salary_min)}–{formatSalary(activeJob.salary_max)}</p>
            <button className="primary-button full-button" type="button" onClick={() => openApplication(activeJob)}>Continue to application</button>
          </section>
        </div>
      )}

      {applicationJob && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setApplicationJob(null)}>
          <section className="modal-panel application-modal" role="dialog" aria-modal="true" aria-labelledby="application-title" onMouseDown={(event) => event.stopPropagation()}>
            <button ref={closeRef} className="modal-close" type="button" aria-label="Close application" onClick={() => setApplicationJob(null)}>×</button>
            <p className="eyebrow">{applicationJob.company_name}</p><h2 id="application-title">Apply for {applicationJob.job_title}</h2>
            <form className="application-form" onSubmit={submitApplication}>
              <div><label htmlFor="resume-url">Resume link *</label><input id="resume-url" name="resumeUrl" type="url" required placeholder="https://..." defaultValue={resumeData.profile.resume_link || ''} /></div>
              <div><label htmlFor="cover-letter">Why are you a good fit? *</label><textarea id="cover-letter" name="coverLetter" required minLength="20" maxLength="3000" rows="6" aria-describedby="cover-help" /><small id="cover-help">Minimum 20 characters.</small></div>
              <div className="consent-row"><input id="application-consent" name="consent" type="checkbox" required /><label htmlFor="application-consent">I confirm this information is accurate and consent to its use for this application.</label></div>
              <button className="primary-button full-button" type="submit">Submit application</button>
            </form>
          </section>
        </div>
      )}

      {showAuth && (
        <div className="modal-backdrop" role="presentation" onMouseDown={() => setShowAuth(false)}>
          <section className="modal-panel auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-heading" onMouseDown={(event) => event.stopPropagation()}>
            <button ref={closeRef} className="modal-close" type="button" aria-label="Close sign-in" onClick={() => setShowAuth(false)}>×</button>
            <p className="eyebrow">Welcome</p><h2 id="auth-heading">{authMode === 'login' ? 'Sign in to Job Portal' : 'Create an account'}</h2>
            <form className="auth-form" onSubmit={authenticate}>
              {authMode === 'register' && <>
                <label htmlFor="full-name">Full name</label><input id="full-name" name="fullName" required autoComplete="name" />
                <label htmlFor="register-city">City</label><input id="register-city" name="city" autoComplete="address-level2" />
                <label htmlFor="register-role">Role</label><select id="register-role" name="roleName" defaultValue="CANDIDATE"><option>CANDIDATE</option><option>EMPLOYER</option><option>RECRUITER</option></select>
              </>}
              <label htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" />
              <label htmlFor="password">Password</label><input id="password" name="password" type="password" required minLength="8" aria-describedby="password-help" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} /><small id="password-help">Use at least 8 characters.</small>
              <button className="primary-button full-button" type="submit">{authMode === 'login' ? 'Sign in' : 'Create account'}</button>
            </form>
            {authMode === 'login' && <div className="demo-logins"><p>Quick demo sign-in</p>{demoAccounts.map((account) => <button type="button" key={account.email} onClick={() => demoLogin(account)}>{account.label}</button>)}</div>}
            <button className="text-button" type="button" onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}>{authMode === 'login' ? 'Create an account' : 'Already have an account? Sign in'}</button>
          </section>
        </div>
      )}
    </>
  )
}

export default App
