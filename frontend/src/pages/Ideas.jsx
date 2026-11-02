import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePagedList } from '../hooks'
import { timeAgo } from '../utils'
import { Empty, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'
import './ideas.css'

const STATUS_LABEL = { OPEN: 'Open', PLANNED: 'Planned', DONE: 'Live', DECLINED: 'Declined' }
const FILTERS = [['', 'Active'], ['PLANNED', 'Planned'], ['DONE', 'Live']]

export default function Ideas() {
  const { me } = useAuth()
  const [sort, setSort] = useState('top')
  const [status, setStatus] = useState('')
  const [title, setTitle] = useState('')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const { items, setItems, loading, error, hasMore, loadMore, reload } = usePagedList(
    (p) => api.get(`/suggestions?sort=${sort}&status=${status}&page=${p}&size=20`),
    [sort, status, me?.id],
  )

  if (!me) return <Empty title="Log in to share ideas"><Link className="btn" to="/login">Log in</Link></Empty>

  async function submit(e) {
    e.preventDefault()
    setErr('')
    setBusy(true)
    try {
      await api.post('/suggestions', { title: title.trim(), details: details.trim() })
      setTitle('')
      setDetails('')
      reload()
    } catch (e2) { setErr(e2.message) } finally { setBusy(false) }
  }

  async function toggleVote(it) {
    const was = it.votedByMe
    setItems((l) => l.map((x) => (x.id === it.id ? { ...x, votedByMe: !was, votes: x.votes + (was ? -1 : 1) } : x)))
    try {
      const r = was ? await api.del(`/suggestions/${it.id}/vote`) : await api.put(`/suggestions/${it.id}/vote`)
      setItems((l) => l.map((x) => (x.id === it.id ? { ...x, votedByMe: r.active, votes: r.count } : x)))
    } catch (e) {
      setItems((l) => l.map((x) => (x.id === it.id ? { ...x, votedByMe: was, votes: it.votes } : x)))
      setErr(e.message)
    }
  }

  async function remove(it) {
    if (!window.confirm('Delete this idea?')) return
    try { await api.del(`/suggestions/${it.id}`); setItems((l) => l.filter((x) => x.id !== it.id)) } catch (e) { setErr(e.message) }
  }

  async function setStatusFor(it, s) {
    try { await api.patch(`/admin/suggestions/${it.id}`, { status: s }); reload() } catch (e) { setErr(e.message) }
  }

  return (
    <>
      <PageHeader title="Ideas" back />
      <p className="mu small-text">Tell us what Wahala should do next. Back the ideas you want most. We build what people ask for.</p>

      <form className="card form" onSubmit={submit}>
        <input value={title} maxLength={120} placeholder="Your idea in one line" onChange={(e) => setTitle(e.target.value)} />
        <textarea value={details} maxLength={1000} rows={3} placeholder="Why would it help? (optional)" onChange={(e) => setDetails(e.target.value)} />
        <button className="btn" disabled={busy || title.trim().length < 5}>{busy ? 'Sending…' : 'Share idea'}</button>
      </form>

      <div className="pills">
        {[['top', 'Most wanted'], ['new', 'Newest']].map(([k, l]) => (
          <button key={k} className={`pill ${sort === k ? 'on' : ''}`} onClick={() => setSort(k)}>{l}</button>
        ))}
        <span style={{ width: 8 }} />
        {FILTERS.map(([k, l]) => (
          <button key={k || 'a'} className={`pill ${status === k ? 'on' : ''}`} onClick={() => setStatus(k)}>{l}</button>
        ))}
        {items[0]?.viewerIsAdmin && (
          <button className={`pill ${status === 'DECLINED' ? 'on' : ''}`} onClick={() => setStatus('DECLINED')}>Declined</button>
        )}
      </div>

      {err && <div className="toast err" onClick={() => setErr('')}>{err}</div>}
      <ErrorNote message={error} onRetry={reload} />
      {loading && items.length === 0 && <Spinner />}
      {!loading && !error && items.length === 0 && <Empty title="No ideas here yet" hint="Be the first to share one." />}

      <div className="list">
        {items.map((it) => (
          <div key={it.id} className="card idea">
            <button className={`vote ${it.votedByMe ? 'on' : ''}`} onClick={() => toggleVote(it)} aria-label="Back this idea">
              <span className="arrow">▲</span>{it.votes}
            </button>
            <div className="idea-body">
              <h3>{it.title}</h3>
              {it.details && <p>{it.details}</p>}
              <div className="row wrap small-text mu">
                {it.status !== 'OPEN' && <span className={`status ${it.status}`}>{STATUS_LABEL[it.status]}</span>}
                <span>{it.author?.displayName} · {timeAgo(it.createdAt)}</span>
                {(it.mine || it.viewerIsAdmin) && <button className="btn small ghost" onClick={() => remove(it)}>Delete</button>}
              </div>
              {it.viewerIsAdmin && (
                <div className="admin-row">
                  {['OPEN', 'PLANNED', 'DONE', 'DECLINED'].map((s) => (
                    <button key={s} className="btn small ghost" disabled={it.status === s} onClick={() => setStatusFor(it, s)}>{STATUS_LABEL[s]}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      {hasMore && <button className="btn ghost center" onClick={loadMore} disabled={loading}>Load more</button>}
    </>
  )
}
