import { useEffect, useState } from 'react'

const labels = { education: 'Education', experience: 'Work experience', certifications: 'Certifications' }
const singular = { education: 'education record', experience: 'work record', certifications: 'certification' }
const maximumCompletionYear = new Date().getFullYear() + 10

function description(type, record) {
  if (type === 'education') return [record.qualification, record.institution, record.completionYear].filter(Boolean).join(' · ')
  if (type === 'experience') return [record.jobTitle, record.organisation, record.startDate, record.current ? 'Current' : record.endDate].filter(Boolean).join(' · ')
  return [record.name, record.completionDate].filter(Boolean).join(' · ')
}

function HistoryForm({ type, record = {}, onSave, onCancel, busy }) {
  const [current, setCurrent] = useState(Boolean(record.current))
  function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const values = Object.fromEntries(form.entries())
    if (type === 'experience') values.current = current
    onSave(values)
  }
  return <form className="profile-form marketplace-panel" onSubmit={submit}>
    <h3>{record.id ? 'Edit' : 'Review and add'} {singular[type]}</h3>
    {record.dateHint && <p>Resume date text · {record.dateHint}. Enter the correct dates below.</p>}
    {type === 'education' && <>
      <div><label htmlFor="history-qualification">Qualification</label><input id="history-qualification" name="qualification" required maxLength="150" defaultValue={record.qualification || ''} /></div>
      <div><label htmlFor="history-institution">Institution</label><input id="history-institution" name="institution" maxLength="150" defaultValue={record.institution || ''} /></div>
      <div><label htmlFor="history-year">Completion year</label><input id="history-year" name="completionYear" type="number" min="1900" max={maximumCompletionYear} defaultValue={record.completionYear || ''} /></div>
    </>}
    {type === 'experience' && <>
      <div><label htmlFor="history-title">Job title</label><input id="history-title" name="jobTitle" required maxLength="150" defaultValue={record.jobTitle || ''} /></div>
      <div><label htmlFor="history-organisation">Organisation</label><input id="history-organisation" name="organisation" required maxLength="150" defaultValue={record.organisation || ''} /></div>
      <div><label htmlFor="history-start">Start date</label><input id="history-start" name="startDate" type="date" required defaultValue={record.startDate || ''} /></div>
      <div><label htmlFor="history-current">Currently working here</label><input id="history-current" type="checkbox" checked={current} onChange={(event) => setCurrent(event.target.checked)} /></div>
      <div><label htmlFor="history-end">End date</label><input id="history-end" name="endDate" type="date" disabled={current} defaultValue={record.endDate || ''} /></div>
    </>}
    {type === 'certifications' && <>
      <div><label htmlFor="history-cert">Certification name</label><input id="history-cert" name="name" required maxLength="150" defaultValue={record.name || ''} /></div>
      <div><label htmlFor="history-completed">Completion date</label><input id="history-completed" name="completionDate" type="date" defaultValue={record.completionDate || ''} /></div>
    </>}
    <div className="bulk-actions"><button className="primary-button" type="submit" disabled={busy}>Save record</button>
      <button className="secondary-button" type="button" onClick={onCancel}>Cancel</button></div>
  </form>
}

export function ProfileHistoryEditor({ api }) {
  const [data, setData] = useState(null)
  const [editing, setEditing] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    api('/api/profile/history').then((result) => { if (active) setData(result) })
      .catch((err) => { if (active) setError(err.message) })
    return () => { active = false }
  }, [api])
  async function save(values) {
    const id = editing.record?.id
    setBusy(true); setError(''); setNotice('')
    try {
      await api(`/api/profile/history/${editing.type}${id ? '/' + id : ''}`, {
        method: id ? 'PUT' : 'POST', body: JSON.stringify(values),
      })
      setData(await api('/api/profile/history')); setEditing(null); setNotice('Profile history saved')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  async function remove(type, id) {
    setBusy(true); setError(''); setNotice('')
    try {
      await api(`/api/profile/history/${type}/${id}`, { method: 'DELETE' })
      setData(await api('/api/profile/history')); setRemoving(null); setNotice('Profile history removed')
    } catch (err) { setError(err.message) }
    finally { setBusy(false) }
  }
  return <section className="marketplace-panel">
    <h2>Education and experience</h2>
    <p>Review resume suggestions and manage your saved education, employment and certifications.</p>
    {error && <p role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
    {!data && !error && <p role="status">Loading profile history…</p>}
    {editing && <HistoryForm key={`${editing.type}-${editing.record?.id || editing.key}`} type={editing.type}
      record={editing.record} onSave={save} onCancel={() => setEditing(null)} busy={busy} />}
    {data && Object.keys(labels).map((type) => <section className="marketplace-panel" key={type}>
      <h3>{labels[type]}</h3>
      {data.records[type].map((record) => <div className="marketplace-row" key={record.id}>
        <span>{description(type, record)}</span>
        <div className="bulk-actions">
          <button className="secondary-button" type="button" onClick={() => { setEditing({ type, record }); setRemoving(null) }}>Edit</button>
          {removing === `${type}-${record.id}`
            ? <><button className="secondary-button" disabled={busy} type="button" onClick={() => remove(type, record.id)}>Confirm removal</button>
              <button className="text-button" type="button" onClick={() => setRemoving(null)}>Cancel</button></>
            : <button className="secondary-button" type="button" onClick={() => setRemoving(`${type}-${record.id}`)}>Remove</button>}
        </div>
      </div>)}
      {!data.records[type].length && <p>No records added.</p>}
      <button className="secondary-button" type="button" onClick={() => setEditing({ type, record: {}, key: 'new' })}>Add {singular[type]}</button>
      {data.suggestions[type].length > 0 && <div>
        <strong>Resume suggestions</strong>
        {data.suggestions[type].map((record, index) => <div className="marketplace-row" key={index}>
          <span>{description(type, record)}</span>
          <button className="secondary-button" type="button" onClick={() => setEditing({ type, record, key: index })}>Review</button>
        </div>)}
      </div>}
    </section>)}
  </section>
}
