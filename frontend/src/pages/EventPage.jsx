import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth, useRequireLogin } from '../auth/AuthContext.jsx'
import { formatWhen, getPosition } from '../utils'
import StoryList from '../components/StoryList.jsx'
import ReportDialog from '../components/ReportDialog.jsx'
import MiniMap from '../components/MiniMap.jsx'
import { Avatar, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'

export default function EventPage() {
  const { id } = useParams()
  const { me } = useAuth()
  const need = useRequireLogin()
  const navigate = useNavigate()
  const [ev, setEv] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState(false)
  const [route, setRoute] = useState(null) // { coords, origin, km, mins }
  const [routing, setRouting] = useState(false)

  async function load() {
    try { setEv(await api.get(`/events/${id}`)) } catch (e) { setError(e.message) }
  }
  useEffect(() => { load() }, [id])

  async function checkin() {
    if (!need()) return
    setBusy(true); setError(''); setNote('')
    try {
      const p = await getPosition()
      const r = await api.post(`/events/${id}/checkin`, { lat: p.lat, lng: p.lng })
      setNote(r.verified ? 'Thanks! This event is now verified.' : 'Thanks, you are checked in.')
      await load()
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }

  async function showRoute() {
    setRouting(true); setError('')
    try {
      const from = await getPosition()
      const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${from.lng},${from.lat};${ev.lng},${ev.lat}?overview=full&geometries=geojson`)
      const j = await r.json()
      if (!r.ok || j.code !== 'Ok' || !j.routes?.length) throw new Error('no route')
      const best = j.routes[0]
      setRoute({ coords: best.geometry.coordinates, origin: from, km: best.distance / 1000, mins: Math.round(best.duration / 60) })
    } catch (e) {
      setError(e.message === 'no route' || e instanceof TypeError ? 'We could not draw a route right now. Use "Open in Google Maps" instead.' : e.message)
    } finally { setRouting(false) }
  }

  async function remove() {
    if (!window.confirm('Delete this event?')) return
    try { await api.del(`/events/${id}`); navigate('/pulse') } catch (e) { setError(e.message) }
  }

  if (!ev) return error ? <ErrorNote message={error} /> : <Spinner />
  const mine = me && ev.organizer?.id === me.id

  return (
    <>
      <PageHeader title="Event" back />
      <div className="card">
        <div className="row">
          {ev.live && <span className="badge live">LIVE</span>}
          {ev.verified ? <span className="badge ok">Verified</span> : <span className="badge">Unverified</span>}
        </div>
        <h2>{ev.title}</h2>
        <p className="mu">{[ev.placeName, formatWhen(ev.startsAt) + (ev.endsAt ? ' – ' + formatWhen(ev.endsAt) : '')].filter(Boolean).join(' · ')}</p>
        {ev.description && <p>{ev.description}</p>}
        <MiniMap lat={ev.lat} lng={ev.lng} live={ev.live} verified={ev.verified} route={route} origin={route?.origin} />
        {route && <p className="route-info"><b>{route.km.toFixed(1)} km</b> · about <b>{route.mins} min</b> by car (live traffic not included)</p>}
        <div className="row">
          <Avatar user={ev.organizer} size={28} />
          <Link to={`/u/${ev.organizer.id}`}>Posted by {ev.organizer.displayName}</Link>
        </div>
        <p className="mu small-text">{ev.confirmations} of 3 people have confirmed this event by being there.</p>
        <div className="row wrap">
          <a className="btn ghost" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${ev.lat},${ev.lng}`}>Open in Google Maps</a>
          <button className="btn" disabled={routing} onClick={showRoute}>{routing ? 'Finding route…' : route ? 'Refresh route' : 'Show route from me'}</button>
          {ev.live && !mine && !ev.checkedInByMe && <button className="btn" disabled={busy} onClick={checkin}>{busy ? 'Checking…' : "I'm here"}</button>}
          {ev.checkedInByMe && <span className="badge ok">You checked in</span>}
          {me && !mine && <button className="btn ghost" onClick={() => (need() ? setReport(true) : null)}>Report</button>}
          {mine && <button className="btn ghost" onClick={remove}>Delete</button>}
          {me && <Link className="btn ghost" to={`/post?event=${ev.id}`}>Share a lesson from this</Link>}
        </div>
        {!ev.live && <p className="mu small-text">Check-in opens when the event is live and you are within 300 m.</p>}
        {note && <div className="ok-note">{note}</div>}
        <ErrorNote message={error} />
      </div>
      <h3 className="section">Stories from this event</h3>
      <StoryList path={`/stories/event/${id}`} />
      {report && <ReportDialog targetType="EVENT" targetId={id} onClose={() => setReport(false)} />}
    </>
  )
}
