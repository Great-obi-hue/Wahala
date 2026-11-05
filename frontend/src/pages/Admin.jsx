import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { Empty, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'
import { timeAgo } from '../utils'
import './admin.css'

const WHERE = { STORY: (id) => `/story/${id}`, EVENT: (id) => `/events/${id}`, USER: (id) => `/u/${id}` }
const TABS = [['OPEN', 'Open'], ['RESOLVED', 'Resolved'], ['DISMISSED', 'Dismissed']]

export default function Admin() {
  const { me } = useAuth()
  const [admin, setAdmin] = useState(null)
  const [tab, setTab] = useState('OPEN')
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  useEffect(() => {
    if (!me) return
    api.get('/admin/me').then((r) => setAdmin(!!r.admin)).catch(() => setAdmin(false))
  }, [me?.id])

  const load = useCallback(() => {
    setItems(null)
    api.get(`/admin/reports?status=${tab}&limit=100`).then(setItems).catch((e) => setError(e.message))
  }, [tab])

  useEffect(() => { if (admin) load() }, [admin, load])

  async function act(label, id, fn) {
    if (!window.confirm(`${label}?`)) return
    setBusy(id); setError('')
    try { await fn(); load() } catch (e) { setError(e.message) } finally { setBusy('') }
  }
  const resolve = (r, takeDown, suspendUser) => api.post(`/admin/reports/${r.id}/resolve`, { takeDown, suspendUser })

  if (!me) return <Empty title="Log in first"><Link className="btn" to="/login">Log in</Link></Empty>
  if (admin === null) return <Spinner />
  if (!admin) return <Empty title="Admins only" hint="This page is for the Wahala team." />

  return (
    <>
      <PageHeader title="Reports" back />
      <div className="chips">
        {TABS.map(([k, l]) => (
          <button key={k} className={`chip ${tab === k ? 'on' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {error && <ErrorNote message={error} onRetry={load} />}
      {!items && !error && <Spinner />}
      {items?.length === 0 && <Empty title="Nothing here" hint="No reports in this list." />}
      {items?.map((r) => (
        <div className="card admin-report" key={r.id}>
          <div className="admin-top">
            <b>{r.targetType}</b>
            <span className="mu">{r.reason.replace('_', ' ').toLowerCase()} · {r.reportsOnTarget} report{r.reportsOnTarget > 1 ? 's' : ''} · {timeAgo(r.createdAt)}</span>
          </div>
          <p className="admin-preview">{r.preview ? r.preview : <i className="mu">Already removed or not found</i>}</p>
          {r.details && <p className="mu admin-details">“{r.details}”</p>}
          <div className="admin-actions">
            {WHERE[r.targetType] && r.preview && <Link className="btn small ghost" to={WHERE[r.targetType](r.targetId)}>Open</Link>}
            {tab === 'OPEN' && (
              <>
                <button className="btn small ghost" disabled={busy === r.id} onClick={() => act('Dismiss this report (content stays)', r.id, () => resolve(r, false, false))}>Dismiss</button>
                {r.targetType !== 'USER' && (
                  <button className="btn small" disabled={busy === r.id} onClick={() => act('Take this down', r.id, () => resolve(r, true, false))}>Take down</button>
                )}
                <button className="btn small danger" disabled={busy === r.id} onClick={() => act(r.targetType === 'USER' ? 'Suspend this user' : 'Take down and suspend the author', r.id, () => resolve(r, r.targetType !== 'USER', true))}>
                  {r.targetType === 'USER' ? 'Suspend user' : 'Take down + suspend'}
                </button>
                {r.targetType === 'EVENT' && r.preview && (
                  <button className="btn small ghost" disabled={busy === r.id} onClick={() => act('Mark this event verified', r.id, () => api.post(`/admin/events/${r.targetId}/verify`))}>Verify</button>
                )}
              </>
            )}
          </div>
        </div>
      ))}
    </>
  )
}
