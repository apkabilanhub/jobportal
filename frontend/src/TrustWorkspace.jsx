import { useCallback, useEffect, useState } from 'react'

export function OperationsPanel({ api }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true
    api('/api/admin/operations').then((result) => { if (active) setData(result) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api, refresh])
  return <section className="workspace-section" aria-labelledby="operations-heading">
    <header className="workspace-section-heading"><div><h2 id="operations-heading">Service health</h2>
      <p>Request metrics for this API instance since startup.</p></div>
      <button className="secondary-button" type="button" onClick={() => { setError(''); setRefresh((n) => n + 1) }}>Refresh metrics</button>
    </header>
    {error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading service metrics…</p>}
    {data && <><p>Uptime · {data.uptimeSeconds}s · Memory · {Math.round(data.memoryBytes / 1048576)} MB</p>
      <ul className="operations-list">{(data.routes || []).map((row) => <li key={row.route}>
        <code>{row.route}</code><span>{row.requests} requests · {row.errors} errors · p95 {row.p95Ms} ms</span>
      </li>)}</ul></>}
  </section>
}

export function ReportJob({ jobId, api, onSignIn, signedIn }) {
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true); setMessage('')
    try {
      const result = await api(`/api/jobs/${jobId}/report`, {
        method: 'POST', body: JSON.stringify({ reason: form.get('reason'), details: form.get('details') }),
      })
      setMessage(result.message); setOpen(false)
    } catch (error) { setMessage(error.message) }
    finally { setBusy(false) }
  }
  return <section className="trust-section" aria-label="Report listing">
    {message && <p role="status">{message}</p>}
    {!signedIn ? <button className="text-button" type="button" onClick={onSignIn}>Sign in to report this listing</button>
      : !open ? <button className="text-button" type="button" onClick={() => setOpen(true)}>Report this listing</button>
        : <form className="profile-form" onSubmit={submit}>
          <label htmlFor="report-reason">Reason</label>
          <select id="report-reason" name="reason" required defaultValue="">
            <option value="">Choose a reason</option>
            <option value="IMPERSONATION">Company impersonation</option>
            <option value="SUSPICIOUS_PAYMENT">Suspicious payment request</option>
            <option value="MISLEADING">Misleading information</option>
            <option value="EXPIRED">Expired or unavailable</option>
            <option value="OTHER">Other concern</option>
          </select>
          <label htmlFor="report-details">What did you notice?</label>
          <textarea id="report-details" name="details" required minLength={8} maxLength={1000} />
          <div className="bulk-actions">
            <button className="primary-button" disabled={busy} type="submit">Submit report</button>
            <button className="secondary-button" type="button" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>}
  </section>
}

export function TrustWorkspace({ api, companies }) {
  const [data, setData] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [companyId, setCompanyId] = useState('')
  const [source, setSource] = useState({ sourceName: '', sourceHost: '', applyHost: '' })
  const reload = useCallback(async () => setData(await api('/api/admin/trust')), [api])
  useEffect(() => {
    let active = true
    api('/api/admin/trust').then((result) => { if (active) setData(result) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api])
  async function update(path, method, body) {
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await api(path, { method, body: JSON.stringify(body) })
      setMessage(result.message); await reload()
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  function evidence(form, name = 'evidence') { return String(new FormData(form).get(name) || '').trim() }
  return <section className="workspace-section trust-workspace" aria-labelledby="trust-heading">
    <header className="workspace-section-heading"><div><h2 id="trust-heading">Trust and moderation</h2>
      <p>Review evidence before verifying employers or approving listing sources.</p></div></header>
    {message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    {!data && !error && <p role="status">Loading trust records…</p>}
    <form className="profile-form" onSubmit={(event) => {
      event.preventDefault()
      const form = event.currentTarget
      const decision = new FormData(form).get('decision') === 'verify'
      void update(`/api/admin/trust/companies/${companyId}`, 'PUT', { verified: decision, evidence: evidence(form) })
    }}>
      <h3>Employer verification</h3>
      <label htmlFor="trust-company">Company</label>
      <select id="trust-company" value={companyId} required onChange={(event) => setCompanyId(event.target.value)}>
        <option value="">Select company</option>
        {companies.map((company) => <option key={company.company_id} value={company.company_id}>{company.company_name}</option>)}
      </select>
      <label htmlFor="trust-decision">Decision</label>
      <select id="trust-decision" name="decision"><option value="verify">Verify employer</option><option value="revoke">Revoke verification</option></select>
      <label htmlFor="trust-evidence">Evidence reference</label>
      <input id="trust-evidence" name="evidence" required minLength={8} maxLength={500} placeholder="Review ticket or evidence reference" />
      <button className="primary-button" disabled={busy || !companyId} type="submit">Save verification</button>
    </form>
    {!!data?.companies?.length && <p>Verified employers · {data.companies.map((company) => company.company_name).join(', ')}</p>}
    <form className="profile-form" onSubmit={(event) => {
      event.preventDefault()
      void update('/api/admin/trust/sources', 'PUT', { companyId: Number(companyId), ...source, enabled: true, evidence: evidence(event.currentTarget) })
    }}>
      <h3>Approve a listing source</h3>
      <p>Uses the selected company above. Enter exact hostnames without paths.</p>
      {['sourceName', 'sourceHost', 'applyHost'].map((key) => <div key={key}>
        <label htmlFor={`trust-${key}`}>{{ sourceName: 'Source name', sourceHost: 'Listing host', applyHost: 'Application host' }[key]}</label>
        <input id={`trust-${key}`} required value={source[key]} onChange={(event) => setSource({ ...source, [key]: event.target.value })} />
      </div>)}
      <label htmlFor="source-evidence">Approval evidence reference</label>
      <input id="source-evidence" name="evidence" required minLength={8} maxLength={500} />
      <button className="primary-button" disabled={busy || !companyId} type="submit">Approve source</button>
    </form>
    {data?.sources?.map((item) => <div className="marketplace-row" key={`${item.company_id}:${item.source_name}`}>
      <span>{item.company_name} · {item.source_name} · {item.enabled ? 'Enabled' : 'Disabled'}</span>
      {!!item.enabled && <button className="secondary-button" type="button" disabled={busy} onClick={() =>
        void update('/api/admin/trust/sources', 'PUT', { companyId: item.company_id, sourceName: item.source_name,
          sourceHost: item.source_host, applyHost: item.apply_host, enabled: false, evidence: item.evidence })}>Disable source</button>}
    </div>)}
    <h3>Listing reports</h3>
    {!data?.reports?.length && <p>No reports to review.</p>}
    {data?.reports?.map((report) => <article className="marketplace-panel" key={report.report_id}>
      <strong>{report.job_title} · {report.company_name}</strong><p>{report.reason} · {report.status}</p><p>{report.details}</p>
      {report.status === 'PENDING' && <form className="profile-form" onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        void update(`/api/admin/trust/reports/${report.report_id}`, 'PATCH', { decision: form.get('decision'), note: form.get('note') })
      }}>
        <label htmlFor={`decision-${report.report_id}`}>Review decision</label>
        <select id={`decision-${report.report_id}`} name="decision"><option value="DISMISSED">Dismiss report</option><option value="HIDDEN">Hide listing</option></select>
        <label htmlFor={`note-${report.report_id}`}>Review note</label>
        <input id={`note-${report.report_id}`} name="note" required minLength={8} maxLength={500} />
        <button className="primary-button" disabled={busy} type="submit">Record decision</button>
      </form>}
      {!!report.hidden && <form onSubmit={(event) => {
        event.preventDefault()
        void update(`/api/admin/trust/jobs/${report.job_id}/visibility`, 'PUT', { hidden: false, note: evidence(event.currentTarget, 'note') })
      }} className="profile-form">
        <label htmlFor={`restore-${report.report_id}`}>Reason to restore listing</label>
        <input id={`restore-${report.report_id}`} name="note" required minLength={8} maxLength={500} />
        <button className="secondary-button" disabled={busy} type="submit">Restore listing</button>
      </form>}
    </article>)}
  </section>
}
