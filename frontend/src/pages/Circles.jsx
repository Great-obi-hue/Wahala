import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth, useRequireLogin } from '../auth/AuthContext.jsx'
import { usePagedList } from '../hooks'
import { Empty, ErrorNote, Modal, PageHeader, Spinner } from '../components/ui.jsx'

function NewCircle({ onClose, onCreated }) {
  const [f, setF] = useState({ name: '', topic: '', description: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('')
    try { onCreated(await api.post('/circles', { name: f.name, topic: f.topic || undefined, description: f.description || undefined })) }
    catch (err) { setError(err.message); setBusy(false) }
  }
  return (
    <Modal title="Start a circle" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <input placeholder="Name (3+ characters)" value={f.name} onChange={set('name')} required minLength={3} maxLength={60} />
        <input placeholder="Topic (e.g. UNILAG, Side hustles)" value={f.topic} onChange={set('topic')} maxLength={100} />
        <textarea rows={3} placeholder="What is it about?" value={f.description} onChange={set('description')} maxLength={500} />
        <ErrorNote message={error} />
        <button className="btn" disabled={busy}>{busy ? 'Creating…' : 'Create'}</button>
      </form>
    </Modal>
  )
}

export default function Circles() {
  const { me } = useAuth()
  const need = useRequireLogin()
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const list = usePagedList((p) => api.get('/circles', { params: { q: query, page: p, size: 20 } }), [query])

  async function toggle(c) {
    if (!need()) return
    try {
      const n = c.joined ? await api.del(`/circles/${c.id}/membership`) : await api.put(`/circles/${c.id}/membership`)
      list.setItems((l) => l.map((x) => (x.id === c.id ? n : x)))
    } catch (e) { alert(e.message) }
  }

  return (
    <>
      <PageHeader title="Circles" right={me && <button className="btn small" onClick={() => setAdding(true)}>New circle</button>} />
      <form className="searchbar" onSubmit={(e) => { e.preventDefault(); setQuery(q.trim()) }}>
        <input placeholder="Search circles" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn small">Search</button>
      </form>
      <div className="list">
        {list.items.map((c) => (
          <div key={c.id} className="card circle-row">
            <Link to={`/circles/${c.id}`} className="grow">
              <strong>{c.name}</strong>
              <div className="mu small-text">{[c.topic, `${c.memberCount} member${c.memberCount === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}</div>
            </Link>
            <button className={`btn small ${c.joined ? 'ghost' : ''}`} onClick={() => toggle(c)}>{c.joined ? 'Joined' : 'Join'}</button>
          </div>
        ))}
      </div>
      {list.loading && <Spinner />}
      <ErrorNote message={list.error} onRetry={list.reload} />
      {!list.loading && !list.error && list.items.length === 0 && <Empty title="No circles found" hint="Start one for your campus, area or hustle." />}
      {list.hasMore && !list.loading && <button className="btn ghost center" onClick={list.loadMore}>Load more</button>}
      {adding && <NewCircle onClose={() => setAdding(false)} onCreated={(c) => navigate(`/circles/${c.id}`)} />}
    </>
  )
}
