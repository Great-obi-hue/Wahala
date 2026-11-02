import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useRequireLogin } from '../auth/AuthContext.jsx'
import StoryList from '../components/StoryList.jsx'
import { Avatar, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'

export default function CircleDetail() {
  const { id } = useParams()
  const need = useRequireLogin()
  const navigate = useNavigate()
  const [c, setC] = useState(null)
  const [members, setMembers] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    setC(null)
    api.get(`/circles/${id}`).then(setC).catch((e) => setError(e.message))
    api.get(`/circles/${id}/members`, { params: { limit: 20 } }).then(setMembers).catch(() => {})
  }, [id])

  async function toggle() {
    if (!need()) return
    try { setC(c.joined ? await api.del(`/circles/${id}/membership`) : await api.put(`/circles/${id}/membership`)) } catch (e) { setError(e.message) }
  }
  async function remove() {
    if (!window.confirm('Delete this circle?')) return
    try { await api.del(`/circles/${id}`); navigate('/circles') } catch (e) { setError(e.message) }
  }

  if (!c) return error ? <ErrorNote message={error} /> : <Spinner />
  return (
    <>
      <PageHeader title={c.name} back />
      <div className="card">
        {c.topic && <div className="mu small-text">{c.topic}</div>}
        {c.description && <p>{c.description}</p>}
        <p className="mu small-text">{c.memberCount} member{c.memberCount === 1 ? '' : 's'}</p>
        <div className="avatar-stack">
          {members.slice(0, 12).map((m) => <Link key={m.user.id} to={`/u/${m.user.id}`} title={m.user.displayName}><Avatar user={m.user} size={32} /></Link>)}
        </div>
        <div className="row wrap">
          <button className={`btn ${c.joined ? 'ghost' : ''}`} onClick={toggle}>{c.joined ? 'Leave circle' : 'Join circle'}</button>
          {c.joined && <Link className="btn" to={`/post?circle=${id}`}>Post here</Link>}
          {c.myRole === 'OWNER' && <button className="btn ghost" onClick={remove}>Delete</button>}
        </div>
        <ErrorNote message={error} />
      </div>
      <h3 className="section">Stories</h3>
      <StoryList path={`/stories/circle/${id}`} />
    </>
  )
}
