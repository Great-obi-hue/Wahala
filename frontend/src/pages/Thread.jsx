import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePolling } from '../hooks'
import { clockTime, dayLabel } from '../utils'
import Icon from '../components/Icon.jsx'
import ReportDialog from '../components/ReportDialog.jsx'
import { Avatar, ErrorNote } from '../components/ui.jsx'

/**
 * WhatsApp-style chat.
 *  /chat/:id           an existing conversation
 *  /chat/new/:userId   opened from "Message" on a profile. Nothing is created until the first message is sent.
 */
export default function Thread() {
  const { id, userId } = useParams()
  const { me } = useAuth()
  const navigate = useNavigate()
  const [msgs, setMsgs] = useState([])
  const [convo, setConvo] = useState(null)
  const [other, setOther] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState(false)
  const [menu, setMenu] = useState(false)
  const last = useRef(null)
  const bottom = useRef(null)
  const ids = useRef(new Set())

  const add = (list) => {
    const fresh = list.filter((m) => !ids.current.has(m.id))
    if (!fresh.length) return
    fresh.forEach((m) => ids.current.add(m.id))
    setMsgs((cur) => [...cur, ...fresh])
    last.current = fresh[fresh.length - 1].createdAt
  }

  useEffect(() => {
    ids.current = new Set(); last.current = null; setMsgs([]); setConvo(null); setOther(null); setError('')
    if (!me) return
    let cancelled = false
    ;(async () => {
      try {
        const [a, r] = await Promise.all([
          api.get('/conversations', { params: { box: 'inbox' } }),
          api.get('/conversations', { params: { box: 'requests' } }),
        ])
        if (cancelled) return
        const all = [...a, ...r]
        if (id) {
          const c = all.find((x) => x.id === id)
          setConvo(c || null); setOther(c?.other || null)
        } else {
          const existing = all.find((x) => x.other.id === userId)
          if (existing) return navigate(`/chat/${existing.id}`, { replace: true })
          const p = await api.get(`/users/${userId}/profile`)
          if (!cancelled) setOther({ id: p.id, displayName: p.displayName, avatarUrl: p.avatarUrl, city: p.city })
        }
      } catch (e) {
        if (!cancelled) setError(e.message)
      }
    })()
    return () => { cancelled = true }
  }, [id, userId, me?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  usePolling(async () => {
    try { add(await api.get(`/conversations/${id}/messages`, { params: { after: last.current || undefined, limit: 50 } })) }
    catch (e) { setError(e.message) }
  }, 4000, !!me && !!id)

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }) }, [msgs.length])

  async function send(e) {
    e.preventDefault()
    const body = text.trim()
    if (!body) return
    setBusy(true); setError('')
    try {
      if (id) {
        add([await api.post(`/conversations/${id}/messages`, { body })])
      } else {
        const c = await api.post('/conversations', { userId, message: body })
        navigate(`/chat/${c.id}`, { replace: true })
      }
      setText('')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  async function accept() {
    try { await api.post(`/conversations/${id}/accept`); setConvo({ ...convo, status: 'ACTIVE' }) } catch (e) { setError(e.message) }
  }
  async function leave() {
    if (!window.confirm('Delete this conversation?')) return
    try { await api.del(`/conversations/${id}`); navigate('/chat') } catch (e) { setError(e.message) }
  }
  async function block() {
    if (!other || !window.confirm(`Block ${other.displayName}?`)) return
    try { await api.put(`/users/${other.id}/block`); navigate('/chat') } catch (e) { setError(e.message) }
  }

  if (!me) return <div className="empty"><strong>Log in to chat</strong><Link className="btn" to="/login">Log in</Link></div>

  const pending = convo?.status === 'PENDING'
  const needsAccept = pending && !convo.requestedByMe

  // group by day
  const rows = []
  let day = ''
  msgs.forEach((m) => {
    const d = dayLabel(m.createdAt)
    if (d !== day) { rows.push({ sep: d, key: `d-${m.id}` }); day = d }
    rows.push(m)
  })

  return (
    <div className="chatpage">
      <header className="chat-head">
        <button className="icon-btn" onClick={() => navigate('/chat')} aria-label="Back"><Icon name="back" /></button>
        {other ? (
          <Link to={`/u/${other.id}`} className="chat-who">
            <Avatar user={other} size={40} />
            <div>
              <strong>{other.displayName}</strong>
              <div className="mu small-text">{other.city || 'Tap to view profile'}</div>
            </div>
          </Link>
        ) : <div className="grow" />}
        <div className="grow" />
        <div className="rel">
          <button className="icon-btn" onClick={() => setMenu((m) => !m)} aria-label="More"><Icon name="dots" /></button>
          {menu && other && (
            <div className="menu" onMouseLeave={() => setMenu(false)}>
              <button onClick={() => { setMenu(false); setReport(true) }}>Report</button>
              <button onClick={() => { setMenu(false); block() }}>Block</button>
              {id && <button onClick={() => { setMenu(false); leave() }}>Delete chat</button>}
            </div>
          )}
        </div>
      </header>

      <div className="chat-body">
        {rows.length === 0 && other && (
          <div className="chat-hint">
            Say hi to {other.displayName}. {userId && 'If they do not follow your circles yet, this goes to their message requests.'}
          </div>
        )}
        {rows.map((m) =>
          m.sep ? (
            <div key={m.key} className="day-sep"><span>{m.sep}</span></div>
          ) : (
            <div key={m.id} className={`bubble ${m.mine ? 'mine' : ''}`}>
              <span className="b-text">{m.body}</span>
              <span className="b-meta">
                {clockTime(m.createdAt)}
                {m.mine && <span className={`ticks ${m.read ? 'seen' : ''}`}>{m.read ? '✓✓' : '✓'}</span>}
              </span>
            </div>
          ),
        )}
        <div ref={bottom} />
      </div>

      {needsAccept && (
        <div className="request-bar">
          <p>{other?.displayName} wants to chat. They will not know you read it until you reply.</p>
          <div className="row"><button className="btn" onClick={accept}>Accept</button><button className="btn ghost" onClick={leave}>Delete</button></div>
        </div>
      )}
      {pending && convo.requestedByMe && <p className="mu small-text center">Waiting for them to accept your request.</p>}
      <ErrorNote message={error} />
      <form className="chat-composer" onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message" maxLength={2000} disabled={needsAccept} autoFocus />
        <button className="send-btn" disabled={busy || !text.trim() || needsAccept} aria-label="Send"><Icon name="send" size={20} /></button>
      </form>
      {report && other && <ReportDialog targetType="USER" targetId={other.id} onClose={() => setReport(false)} />}
    </div>
  )
}
