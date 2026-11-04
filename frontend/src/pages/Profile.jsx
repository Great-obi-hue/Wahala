import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import StoryList from '../components/StoryList.jsx'
import Lightbox from '../components/Lightbox.jsx'
import ReportDialog from '../components/ReportDialog.jsx'
import { Avatar, Empty, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'

export default function Profile({ self }) {
  const params = useParams()
  const { me } = useAuth()
  const navigate = useNavigate()
  const id = self ? me?.id : params.id
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [report, setReport] = useState(false)
  const [photo, setPhoto] = useState(false)

  useEffect(() => {
    if (!id) return
    setP(null)
    api.get(`/users/${id}/profile`).then(setP).catch((e) => setError(e.message))
  }, [id])

  if (self && !me) return <Empty title="Log in to see your profile"><Link className="btn" to="/login">Log in</Link></Empty>
  if (!p) return error ? <ErrorNote message={error} /> : <Spinner />
  const mine = me && p.id === me.id

  async function block() {
    if (!window.confirm(`Block ${p.displayName}?`)) return
    try { await api.put(`/users/${p.id}/block`); navigate('/') } catch (e) { setError(e.message) }
  }

  return (
    <>
      <PageHeader title={mine ? 'Me' : 'Profile'} back={!self} right={mine && <Link className="btn small ghost" to="/settings">Settings</Link>} />
      <div className="card profile">
        {p.avatarUrl ? (
          <button type="button" onClick={() => setPhoto(true)} aria-label="View photo" style={{ background: 'none', border: 0, padding: 0, cursor: 'zoom-in' }}>
            <Avatar user={p} size={92} ring />
          </button>
        ) : <Avatar user={p} size={92} ring />}
        {photo && <Lightbox src={p.avatarUrl} onClose={() => setPhoto(false)} />}
        <h2>{p.displayName}</h2>
        {p.city && <div className="mu">{p.city}</div>}
        {p.bio && <p>{p.bio}</p>}
        <div className="stats">
          <div><b>{p.storyCount}</b><span>stories</span></div>
          <div><b>{p.helpfulScore}</b><span>helped</span></div>
        </div>
        {p.badges?.length > 0 && (
          <div className="chips wrap">{p.badges.map((b) => <span key={b.id} className="badge ok" title={b.description}>{b.name}</span>)}</div>
        )}
        {me && !mine && (
          <div className="row wrap">
            <button className="btn" onClick={() => navigate(`/chat/new/${p.id}`)}>Message</button>
            <button className="btn ghost" onClick={() => setReport(true)}>Report</button>
            <button className="btn ghost" onClick={block}>Block</button>
          </div>
        )}
        <ErrorNote message={error} />
      </div>
      <h3 className="section">Stories</h3>
      <StoryList path={`/stories/user/${p.id}`} />
      {report && <ReportDialog targetType="USER" targetId={p.id} onClose={() => setReport(false)} />}
    </>
  )
}
