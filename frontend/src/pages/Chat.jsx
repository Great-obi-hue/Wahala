import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePolling } from '../hooks'
import { clockTime, dayLabel } from '../utils'
import { Avatar, Empty, ErrorNote, PageHeader } from '../components/ui.jsx'

function stamp(iso) {
  if (!iso) return ''
  const d = dayLabel(iso)
  return d === 'Today' ? clockTime(iso) : d === 'Yesterday' ? d : new Date(iso).toLocaleDateString()
}

export default function Chat() {
  const { me } = useAuth()
  const [box, setBox] = useState('inbox')
  const [list, setList] = useState(null)
  const [error, setError] = useState('')

  const load = async () => {
    try { setList(await api.get('/conversations', { params: { box } })); setError('') } catch (e) { setError(e.message) }
  }
  usePolling(load, 15000, !!me)
  const switchBox = (b) => { setList(null); setBox(b) }

  if (!me) return <Empty title="Log in to chat"><Link className="btn" to="/login">Log in</Link></Empty>
  return (
    <>
      <PageHeader title="Chats" />
      <div className="tabs">
        <button className={box === 'inbox' ? 'on' : ''} onClick={() => switchBox('inbox')}>Chats</button>
        <button className={box === 'requests' ? 'on' : ''} onClick={() => switchBox('requests')}>Requests</button>
      </div>
      <ErrorNote message={error} onRetry={load} />
      {list && list.length === 0 && (
        <Empty title={box === 'inbox' ? 'No chats yet' : 'No message requests'} hint="Open someone's profile and tap Message to start." />
      )}
      <div className="convo-list">
        {(list || []).map((c) => (
          <Link key={c.id} to={`/chat/${c.id}`} className="convo">
            <Avatar user={c.other} size={54} />
            <div className="convo-mid">
              <div className="convo-top">
                <strong>{c.other.displayName}</strong>
                <span className={`mu small-text ${c.unread > 0 ? 'hot' : ''}`}>{stamp(c.lastMessageAt)}</span>
              </div>
              <div className="convo-bottom">
                <span className="ellipsis mu">{c.lastMessage}</span>
                {c.unread > 0 && <i className="dot inline">{c.unread}</i>}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  )
}
