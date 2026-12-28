import { useEffect, useState } from 'react'
import CompanyLogo from './CompanyLogo.jsx'
import { MatchBreakdown } from './MarketplaceWorkspace.jsx'

const formatDate = (value) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleDateString('en', { dateStyle: 'medium' })
}

const profileFields = [
  { label: 'Location', hasValue: (profile) => Boolean(profile.city?.trim()) },
  { label: 'Current role', hasValue: (profile) => Boolean(profile.current_job_title?.trim()) },
  { label: 'Education', hasValue: (profile) => Boolean(profile.highest_qualification?.trim()) },
  { label: 'Experience', hasValue: (profile) => profile.total_experience !== null && profile.total_experience !== undefined && profile.total_experience !== '' },
  { label: 'Resume', hasValue: (profile, resumeData) => Boolean(profile.resume_link || resumeData.profile?.resume_link || resumeData.resumes?.length) },
]

const statusLabel = (status) => String(status || 'APPLIED').replaceAll('_', ' ')

export function CandidateDashboard({
  candidateName,
  profile = {},
  resumeData = { profile: {}, resumes: [] },
  applications = [],
  savedJobs = [],
  interviews = [],
  matches = [],
  loading = false,
  onNavigate,
  onOpenJob,
  onRemoveSaved,
}) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])
  if (loading) return <section className="workspace" role="status">Loading your dashboard…</section>

  const completedFields = profileFields.filter((field) => field.hasValue(profile, resumeData))
  const completion = Math.round((completedFields.length / profileFields.length) * 100)
  const interviewCount = applications.filter((application) => application.status === 'INTERVIEW').length
  const offerCount = applications.filter((application) => ['OFFERED', 'SELECTED'].includes(application.status)).length
  const recentApplications = [...applications]
    .sort((a, b) => new Date(b.application_date).getTime() - new Date(a.application_date).getTime())
    .slice(0, 3)
  const recommendedJobs = matches.slice(0, 3)
  const upcomingInterviews = interviews.filter((item) => item.interview_status === 'SCHEDULED' &&
    item.response_status !== 'DECLINED' && new Date(item.scheduled_at).getTime() >= now)
    .sort((a, b) => new Date(a.scheduled_at) - new Date(b.scheduled_at)).slice(0, 3)

  return (
    <section className="workspace candidate-dashboard" aria-labelledby="candidate-dashboard-heading">
      <header className="candidate-welcome">
        <div>
          <p className="eyebrow">Candidate home</p>
          <h1 id="candidate-dashboard-heading">Welcome back, {candidateName?.split(' ')[0] || 'there'}.</h1>
          <p>Pick up where you left off and keep your next opportunity moving.</p>
        </div>
        <div className="candidate-dashboard-actions">
          <button className="primary-button" type="button" onClick={() => onNavigate('jobs')}>Explore jobs</button>
          <button className="details-button" type="button" onClick={() => onNavigate('profile')}>Edit profile</button>
        </div>
      </header>

      <div className="candidate-dashboard-stats" aria-label="Your job search overview">
        <button type="button" aria-label={`Applications: ${applications.length}`} onClick={() => onNavigate('applications')}><strong>{applications.length}</strong><span>Applications</span></button>
        <button type="button" aria-label={`Interview-stage applications: ${interviewCount}`} onClick={() => onNavigate('interviews')}><strong>{interviewCount}</strong><span>Interview stage</span></button>
        <button type="button" aria-label={`Offers: ${offerCount}`} onClick={() => onNavigate('applications')}><strong>{offerCount}</strong><span>Offers</span></button>
        <button type="button" aria-label={`Saved jobs: ${savedJobs.length}`} onClick={() => onNavigate('saved')}><strong>{savedJobs.length}</strong><span>Saved jobs</span></button>
      </div>

      <div className="candidate-dashboard-grid">
        <section className="candidate-dashboard-panel" aria-labelledby="upcoming-interviews-heading">
          <div className="candidate-panel-heading">
            <div><p className="eyebrow">Your schedule</p><h2 id="upcoming-interviews-heading">Upcoming interviews</h2></div>
            <button className="text-button" type="button" onClick={() => onNavigate('interviews')}>View all →</button>
          </div>
          {upcomingInterviews.length ? <div className="dashboard-application-list">
            {upcomingInterviews.map((item) => <article className="dashboard-application" key={item.id}>
              <div className="dashboard-application-info"><h3>{item.job_title}</h3>
                <p>{item.company_name} · {new Date(item.scheduled_at).toLocaleString()}</p></div>
              <span className="status-badge">{item.response_status || 'Awaiting response'}</span>
            </article>)}
          </div> : <p className="empty-state compact">No upcoming interviews scheduled.</p>}
        </section>
        <section className="candidate-dashboard-panel profile-progress-panel" aria-labelledby="profile-progress-heading">
          <div className="candidate-panel-heading">
            <div><p className="eyebrow">Get noticed</p><h2 id="profile-progress-heading">Profile strength</h2></div>
            <strong className="completion-value">{completion}%</strong>
          </div>
          <progress aria-label="Profile completion" max="100" value={completion}>{completion}%</progress>
          <p className="panel-copy">A complete profile gives employers a clearer picture of your experience.</p>
          <ul className="profile-checklist">
            {profileFields.map((field) => {
              const complete = field.hasValue(profile, resumeData)
              return <li className={complete ? 'is-complete' : ''} key={field.label}><span aria-hidden="true">{complete ? '✓' : '○'}</span>{field.label}<span>{complete ? 'Added' : 'Add details'}</span></li>
            })}
          </ul>
          <button className="text-button candidate-inline-action" type="button" onClick={() => onNavigate(completion === 100 ? 'resume' : 'profile')}>
            {completion === 100 ? 'Review your resume' : 'Complete your profile'} →
          </button>
        </section>

        <section className="candidate-dashboard-panel dashboard-activity-panel" aria-labelledby="recent-applications-heading">
          <div className="candidate-panel-heading">
            <div><p className="eyebrow">Keep track</p><h2 id="recent-applications-heading">Recent applications</h2></div>
            <button className="text-button" type="button" onClick={() => onNavigate('applications')}>View all →</button>
          </div>
          {recentApplications.length ? (
            <div className="dashboard-application-list">
              {recentApplications.map((application) => (
                <article className="dashboard-application" key={application.application_id}>
                  <CompanyLogo companyName={application.company_name} companyId={application.company_id} size="small" className="dashboard-company-mark" />
                  <div className="dashboard-application-info">
                    <h3>{application.job_title}</h3>
                    <p>{application.company_name || 'Company'} · Applied {formatDate(application.application_date)}</p>
                  </div>
                  <span className={`status-badge status-${String(application.status || 'APPLIED').toLowerCase()}`}>{statusLabel(application.status)}</span>
                </article>
              ))}
            </div>
          ) : <p className="empty-state compact">Your applications will show up here after you apply to a role.</p>}
        </section>

        <section className="candidate-dashboard-panel" aria-labelledby="saved-jobs-heading">
          <div className="candidate-panel-heading">
            <div><p className="eyebrow">Your shortlist</p><h2 id="saved-jobs-heading">Saved jobs</h2></div>
            <button className="text-button" type="button" onClick={() => onNavigate('saved')}>View all →</button>
          </div>
          {savedJobs.length ? (
            <div className="dashboard-job-list">
              {savedJobs.slice(0, 3).map((job) => (
                <article className="dashboard-job" key={job.job_id}>
                  <button className="dashboard-job-summary" type="button" aria-label={`Open ${job.job_title} at ${job.company_name || 'company'}${job.city ? ` in ${job.city}` : ''}`} onClick={() => onOpenJob(job)}>
                    <CompanyLogo companyName={job.company_name} companyId={job.company_id} size="small" className="dashboard-company-mark" />
                    <span><strong>{job.job_title}</strong><small>{job.company_name || 'Company'}{job.city ? ` · ${job.city}` : ''}</small></span>
                  </button>
                  <button className="dashboard-remove-button" type="button" aria-label={`Remove ${job.job_title} from saved jobs`} onClick={() => onRemoveSaved(job.job_id)}>Remove</button>
                </article>
              ))}
            </div>
          ) : <p className="empty-state compact">Save roles that interest you and compare them here.</p>}
        </section>

        <section className="candidate-dashboard-panel" aria-labelledby="recommended-jobs-heading">
          <div className="candidate-panel-heading">
            <div><p className="eyebrow">Picked for your profile</p><h2 id="recommended-jobs-heading">Recommended jobs</h2></div>
            <button className="text-button" type="button" onClick={() => onNavigate('jobs')}>Browse jobs →</button>
          </div>
          {recommendedJobs.length ? (
            <div className="dashboard-job-list">
              {recommendedJobs.map((job) => (
                <article className="dashboard-job" key={job.job_id}>
                  <button className="dashboard-job-summary" type="button" aria-label={`Open recommended role ${job.job_title}`} onClick={() => onOpenJob(job)}>
                    <span className="dashboard-company-mark recommendation-mark" aria-hidden="true">✦</span>
                    <span><strong>{job.job_title}</strong><small>Profile match</small></span>
                  </button>
                  <span className="match-score">{job.final_score !== null && job.final_score !== undefined && job.final_score !== '' && Number.isFinite(Number(job.final_score)) ? `${Math.round(Number(job.final_score))}% match` : 'Recommended'}</span>
                  <MatchBreakdown match={job} />
                </article>
              ))}
            </div>
          ) : <p className="empty-state compact">Add your skills and experience to get more relevant recommendations.</p>}
        </section>
      </div>
    </section>
  )
}
