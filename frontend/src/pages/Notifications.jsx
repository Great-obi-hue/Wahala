import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { timeAgo } from '../utils'
import PushToggle from '../components/PushToggle.jsx'
import { Avatar, Empty, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'

function describe(n) {
  const who = n.actor?.displayName || 'Someone'
  switch (n.type) {
    case 'COMMENT': return [`${who} commented on your story`, n.text]
    case 'REPLY': return [`${who} replied to your comment`, n.text]
    case 'MISTAKE_SAVED_ME': return [`${who} says your story saved them from a mistake`, '']
    case 'MESSAGE_REQUEST': return [`${who} sent you a message request`, n.text]
    case 'EVENT_VERIFIED': return ['Your event is now verified', '']
    case 'BADGE': return [`You earned a badge${n.text ? ': ' + n.text : ''}`, '']
    case 'SUGGESTION_UPDATE': return [n.text || 'Your idea has an update', '']
    default: return [n.text || 'New activity', '']
  }
}

function target(n) {
  if (n.type === 'BADGE') return '/me'
  if (n.type === 'SUGGESTION_UPDATE') return '/ideas'
  if (n.type === 'EVENT_VERIFIED') return n.refId ? `/events/${n.refId}` : '/pulse'
  if (n.type === 'MESSAGE_REQUEST') return '/chat'
  return n.refId ? `/story/${n.refId}` : '/'
}

export default function Notifications() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!me) return
    api.get('/notifications', { params: { limit: 50 } }).then(setList).catch((e) => setError(e.message))
  }, [me])

  async function open(n) {
    if (!n.read) api.post(`/notifications/${n.id}/read`).catch(() => {})
    navigate(target(n))
  }
  async function readAll() {
    try { await api.post('/notifications/read-all'); setList((l) => l.map((n) => ({ ...n, read: true }))) } catch (e) { setError(e.message) }
  }

  if (!me) return <Empty title="Log in to see notifications"><Link className="btn" to="/login">Log in</Link></Empty>
  return (
    <>
      <PageHeader title="Notifications" right={list?.some((n) => !n.read) && <button className="btn small ghost" onClick={readAll}>Mark all read</button>} />
      <PushToggle variant="banner" />
      <ErrorNote message={error} />
      {!list && !error && <Spinner />}
      {list && list.length === 0 && <Empty title="All quiet" hint="You will see comments and replies here." />}
      <div className="list">
        {(list || []).map((n) => (
          <button key={n.id} className={`card notif ${n.read ? '' : 'unread'}`} onClick={() => open(n)}>
            {n.actor ? <Avatar user={n.actor} size={36} /> : <span className="avatar" style={{ width: 36, height: 36 }}>!</span>}
            <div className="grow left">
              <div><b>{describe(n)[0]}</b></div>
              {describe(n)[1] && <div className="mu small-text ellipsis">{describe(n)[1]}</div>}
              <div className="mu small-text">{timeAgo(n.createdAt)}</div>
            </div>
          </button>
        ))}
      </div>
    </>
  )
}
