import { useState } from 'react'

function SourcingCard({ request, candidates, onShortlist }) {
  const [query, setQuery] = useState('')
  const [candidateId, setCandidateId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const shortlisted = new Set(String(request.shortlisted_ids || '').split(',').filter(Boolean))
  const matches = candidates.filter((candidate) => !shortlisted.has(String(candidate.candidate_id)) &&
    [candidate.first_name, candidate.last_name, candidate.current_job_title, candidate.city, candidate.skills]
      .join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  async function submit(event) {
    event.preventDefault()
    if (!candidateId || busy) return
    setBusy(true); setError('')
    try {
      if (await onShortlist(request.sourcing_id, Number(candidateId))) { setCandidateId(''); setQuery('') }
      else setError('Could not shortlist this candidate. Refresh and try again.')
    } catch (err) { setError(err.message || 'Could not shortlist this candidate.') }
    finally { setBusy(false) }
  }
  const names = candidates.filter((candidate) => shortlisted.has(String(candidate.candidate_id)))
    .map((candidate) => `${candidate.first_name} ${candidate.last_name}`)
  return <article className="sourcing-card">
    <header><div><h2>{request.job_title}</h2><p>{request.company_name}</p></div>
      <span className="status-badge">{request.request_status}</span></header>
    <p>{shortlisted.size} shortlisted{names.length ? ` · ${names.join(', ')}` : ''}</p>
    <form className="profile-form" onSubmit={submit}>
      <label htmlFor={`candidate-search-${request.sourcing_id}`}>Find a candidate</label>
      <input id={`candidate-search-${request.sourcing_id}`} value={query} onChange={(event) => { setQuery(event.target.value); setCandidateId('') }}
        placeholder="Name, role, location or skills" />
      <label htmlFor={`candidate-${request.sourcing_id}`}>Candidate</label>
      <select id={`candidate-${request.sourcing_id}`} value={candidateId} required onChange={(event) => setCandidateId(event.target.value)}>
        <option value="">Select candidate</option>
        {matches.map((candidate) => <option key={candidate.candidate_id} value={candidate.candidate_id}>
          {candidate.first_name} {candidate.last_name} · {candidate.current_job_title || 'Role not provided'} · {candidate.city || 'Location not provided'}
        </option>)}
      </select>
      {!matches.length && <p>No available candidates match this search.</p>}
      {error && <p role="alert">{error}</p>}
      <button className="primary-button" type="submit" disabled={!candidateId || busy}>{busy ? 'Shortlisting…' : 'Shortlist candidate'}</button>
    </form>
  </article>
}

export function ConsultantWorkspace({ requests, candidates, onShortlist }) {
  const [query, setQuery] = useState('')
  const visible = requests.filter((request) => `${request.job_title} ${request.company_name} ${request.request_status}`
    .toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="workspace" aria-labelledby="consultant-heading">
    <p className="eyebrow">Consultant workspace</p><h1 id="consultant-heading">Sourcing requests</h1>
    <p>Review assigned roles and manage candidate shortlists.</p>
    <div className="stats-strip">
      <div><strong>{requests.length}</strong><span>Assigned requests</span></div>
      <div><strong>{requests.reduce((count, request) => count + String(request.shortlisted_ids || '').split(',').filter(Boolean).length, 0)}</strong><span>Shortlisted candidates</span></div>
    </div>
    <div className="pipeline-filters"><div><label htmlFor="sourcing-search">Search requests</label>
      <input id="sourcing-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Role, company or status" /></div>
      <p role="status">{visible.length} requests shown</p></div>
    <div className="consultant-grid">{visible.map((request) =>
      <SourcingCard key={request.sourcing_id} request={request} candidates={candidates} onShortlist={onShortlist} />)}</div>
    {!visible.length && <p className="empty-state">{requests.length ? 'No requests match your search.' : 'No sourcing requests assigned.'}</p>}
  </section>
}
