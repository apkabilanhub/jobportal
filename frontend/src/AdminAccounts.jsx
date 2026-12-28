import { useState } from 'react'

const roles = ['CANDIDATE', 'EMPLOYER', 'RECRUITER', 'CONSULTANT', 'ADMIN']
const pageSize = 20

function AccountRow({ user, isCurrentUser, onUpdate }) {
  const [role, setRole] = useState(user.role_name)
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function save() {
    setBusy(true); setError('')
    try {
      if (await onUpdate(user.user_id, role)) setReview(false)
      else setError('Role update failed. Try again.')
    } finally { setBusy(false) }
  }
  return <tr>
    <th scope="row">{user.full_name}{isCurrentUser ? ' (you)' : ''}</th><td>{user.email}</td>
    <td><label className="sr-only" htmlFor={`role-${user.user_id}`}>Role for {user.full_name}</label>
      <select id={`role-${user.user_id}`} value={role} disabled={isCurrentUser || busy}
        onChange={(event) => { setRole(event.target.value); setReview(false); setError('') }}>
        {roles.map((option) => <option key={option}>{option}</option>)}
      </select></td>
    <td>{role !== user.role_name && (review ? <>
      <span>Change to {role}?</span>
      <button className="secondary-button" type="button" disabled={busy} onClick={() => void save()}>Confirm role</button>
      <button className="text-button" type="button" disabled={busy} onClick={() => setReview(false)}>Cancel</button>
    </> : <button className="secondary-button" type="button" onClick={() => setReview(true)}>Review change</button>)}
      {error && <p role="alert">{error}</p>}</td>
  </tr>
}

export function AdminAccounts({ users, currentUserId, onUpdate }) {
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [page, setPage] = useState(1)
  const filtered = users.filter((user) => (!role || user.role_name === role) &&
    `${user.full_name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase()))
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const current = Math.min(page, pages)
  return <section className="workspace-section">
    <header className="workspace-section-heading"><div><h2>User role management</h2><p>Search accounts and review role changes before saving.</p></div>
      <span>{filtered.length} accounts</span></header>
    <div className="pipeline-filters">
      <div><label htmlFor="admin-account-search">Search accounts</label><input id="admin-account-search" value={query}
        onChange={(event) => { setQuery(event.target.value); setPage(1) }} placeholder="Name or email" /></div>
      <div><label htmlFor="admin-role-filter">Role</label><select id="admin-role-filter" value={role}
        onChange={(event) => { setRole(event.target.value); setPage(1) }}><option value="">All roles</option>
        {roles.map((option) => <option key={option}>{option}</option>)}</select></div>
    </div>
    <div className="table-wrap" tabIndex="0" role="region" aria-label="User role management table">
      <table><caption className="sr-only">User account roles</caption>
        <thead><tr><th scope="col">User</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Action</th></tr></thead>
        <tbody>{filtered.slice((current - 1) * pageSize, current * pageSize).map((user) =>
          <AccountRow key={`${user.user_id}-${user.role_name}`} user={user} isCurrentUser={user.user_id === currentUserId} onUpdate={onUpdate} />)}</tbody>
      </table>
    </div>
    {!filtered.length && <p className="empty-state">No accounts match these filters.</p>}
    {pages > 1 && <nav className="company-pagination" aria-label="Account pages">
      <button className="secondary-button" type="button" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</button>
      <span>Page {current} of {pages}</span>
      <button className="secondary-button" type="button" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</button>
    </nav>}
  </section>
}
