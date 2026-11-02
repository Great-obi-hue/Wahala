import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth, useRequireLogin } from '../auth/AuthContext.jsx'
import { timeAgo } from '../utils'
import { Avatar, ErrorNote } from './ui.jsx'
import ReportDialog from './ReportDialog.jsx'

/** Loaded only when the comment icon is tapped. */
export default function Comments({ storyId, onCountChange }) {
  const { me } = useAuth()
  const need = useRequireLogin()
  const [list, setList] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(0)
  const [last, setLast] = useState(true)
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState(null)
  const [busy, setBusy] = useState(false)
  const [reporting, setReporting] = useState(null)

  async function load(p) {
    setLoading(true)
    setError('')
    try {
      const res = await api.get(`/stories/${storyId}/comments`, { params: { page: p, size: 30 } })
      setList((prev) => (p === 0 ? res.content : [...prev, ...res.content]))
      setPage(p)
      setLast(res.last)
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    load(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storyId])

  async function send(e) {
    e.preventDefault()
    if (!need() || !text.trim()) return
    setBusy(true)
    setError('')
    try {
      const c = await api.post(`/stories/${storyId}/comments`, { body: text.trim(), parentId: replyTo?.id })
      setList((l) => [...l, c])
      setText('')
      setReplyTo(null)
      onCountChange?.(1)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function remove(c) {
    try {
      await api.del(`/comments/${c.id}`)
      setList((l) => l.filter((x) => x.id !== c.id && x.parentId !== c.id))
      onCountChange?.(-1)
    } catch (err) {
      setError(err.message)
    }
  }

  const top = list.filter((c) => !c.parentId)
  const replies = (id) => list.filter((c) => c.parentId === id)

  const Row = ({ c, child }) => (
    <div className={`comment ${child ? 'child' : ''}`}>
      <Link to={`/u/${c.author.id}`}><Avatar user={c.author} size={child ? 26 : 32} /></Link>
      <div className="comment-body">
        <div className="comment-meta">
          <Link to={`/u/${c.author.id}`}><b>{c.author.displayName}</b></Link>
          {c.byStoryAuthor && <span className="op">Author</span>}
          <span className="mu">{timeAgo(c.createdAt)}</span>
        </div>
        <p>{c.body}</p>
        <div className="comment-actions">
          {!child && <button onClick={() => (need() ? setReplyTo(c) : null)}>Reply</button>}
          {c.mine ? <button onClick={() => remove(c)}>Delete</button> : me && <button onClick={() => setReporting(c.id)}>Report</button>}
        </div>
      </div>
    </div>
  )

  return (
    <div className="comments">
      {top.map((c) => (
        <div key={c.id}>
          <Row c={c} />
          {replies(c.id).map((r) => <Row key={r.id} c={r} child />)}
        </div>
      ))}
      {!loading && list.length === 0 && <p className="mu small-text">No comments yet. Say something helpful.</p>}
      {loading && <p className="mu small-text">Loading…</p>}
      {!last && !loading && <button className="btn small ghost" onClick={() => load(page + 1)}>More comments</button>}
      <ErrorNote message={error} />
      <form className="composer" onSubmit={send}>
        {replyTo && (
          <div className="replying">
            Replying to {replyTo.author.displayName}
            <button type="button" onClick={() => setReplyTo(null)}>Cancel</button>
          </div>
        )}
        <div className="row">
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={me ? 'Add a comment' : 'Log in to comment'} maxLength={1000} />
          <button className="btn small" disabled={busy || !text.trim()}>Send</button>
        </div>
      </form>
      {reporting && <ReportDialog targetType="COMMENT" targetId={reporting} onClose={() => setReporting(null)} />}
    </div>
  )
}
