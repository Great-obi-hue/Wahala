import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import maplibregl from '../map'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { LAGOS, MAP_STYLE_URL, mapStyleFor } from '../config'
import { useTheme } from '../theme'
import { defaultLocalInput, formatWhen, getPosition, localInputToIso } from '../utils'
import LocationPicker from '../components/LocationPicker.jsx'
import { Empty, ErrorNote, Modal, PageHeader } from '../components/ui.jsx'

const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)

function NewEvent({ center, onClose, onCreated }) {
  const [f, setF] = useState({ title: '', description: '', placeName: '', startsAt: defaultLocalInput(0), endsAt: defaultLocalInput(120) })
  const [pos, setPos] = useState(center)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  async function here() {
    try { setPos(await getPosition()); setError('') } catch (e) { setError(e.message) }
  }
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const ev = await api.post('/events', {
        title: f.title, description: f.description || undefined, placeName: f.placeName || undefined,
        lat: pos.lat, lng: pos.lng, startsAt: localInputToIso(f.startsAt), endsAt: localInputToIso(f.endsAt),
      })
      onCreated(ev)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal title="Post an event" onClose={onClose}>
      <form className="form" onSubmit={submit}>
        <input placeholder="What is happening?" value={f.title} onChange={set('title')} required minLength={3} maxLength={200} />
        <input placeholder="Place name (e.g. Yaba bus stop)" value={f.placeName} onChange={set('placeName')} maxLength={200} />
        <textarea rows={3} placeholder="Details (optional)" value={f.description} onChange={set('description')} maxLength={1000} />
        <label>Where is it? Search a place, or tap the map to drop the pin</label>
        <LocationPicker value={pos} onChange={(p) => {
          setPos({ lat: p.lat, lng: p.lng })
          if (p.name && !f.placeName) setF((x) => ({ ...x, placeName: p.name.split(',')[0] }))
        }} />
        <button type="button" className="btn ghost" onClick={here}>Use my current location</button>
        <label>Starts</label>
        <input type="datetime-local" value={f.startsAt} min={toLocalInput(new Date(Date.now() - 5 * 3600000))} max={toLocalInput(new Date(Date.now() + 14 * 86400000))}
          onChange={(e) => setF({ ...f, startsAt: e.target.value, endsAt: toLocalInput(new Date(new Date(e.target.value).getTime() + 2 * 3600000)) })} required />
        <label>Ends</label>
        <input type="datetime-local" value={f.endsAt} min={f.startsAt} max={toLocalInput(new Date(new Date(f.startsAt).getTime() + 24 * 3600000))} onChange={set('endsAt')} required />
        <p className="mu small-text">An event can start within the next 14 days and last up to 24 hours.</p>
        <ErrorNote message={error} />
        <button className="btn" disabled={busy}>{busy ? 'Posting…' : 'Post event'}</button>
      </form>
    </Modal>
  )
}

export default function Pulse() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const theme = useTheme()
  const styleRef = useRef(mapStyleFor(theme.resolved))
  const el = useRef(null)
  const map = useRef(null)
  const markers = useRef([])
  const popup = useRef(null)
  const [center, setCenter] = useState(LAGOS)
  const [status, setStatus] = useState('all')
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)

  const userMoved = useRef(false) // once you post or pick something, a late GPS fix must not yank the map away
  const loadId = useRef(0)

  useEffect(() => {
    getPosition().then((p) => { if (!userMoved.current) setCenter(p) }).catch(() => {})
  }, [])

  useEffect(() => {
    map.current = new maplibregl.Map({
      container: el.current,
      style: styleRef.current,
      center: [LAGOS.lng, LAGOS.lat],
      zoom: 11,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    })
    map.current.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    // Google-Maps style: drag to move, wheel / pinch / double-tap to zoom, plus "my location" and full screen.
    map.current.scrollZoom.setWheelZoomRate(1 / 600)
    map.current.addControl(new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, trackUserLocation: true }), 'top-right')
    map.current.addControl(new maplibregl.FullscreenControl(), 'top-right')
    return () => map.current.remove()
  }, [])

  useEffect(() => {
    const next = mapStyleFor(theme.resolved)
    if (map.current && next !== styleRef.current) {
      styleRef.current = next
      map.current.setStyle(next)
    }
  }, [theme.resolved])

  useEffect(() => {
    map.current?.easeTo({ center: [center.lng, center.lat], zoom: 12 })
  }, [center])

  async function load() {
    const id = ++loadId.current // an older, slower answer must never overwrite a newer one
    setLoading(true)
    setError('')
    try {
      const list = await api.get('/events/nearby', { params: { lat: center.lat, lng: center.lng, radiusKm: 50, status, limit: 100 } })
      if (id === loadId.current) setEvents(list)
    } catch (e) {
      if (id === loadId.current) setError(e.message)
    } finally {
      if (id === loadId.current) setLoading(false)
    }
  }
  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center, status])

  /** Fly to an event, open a small card on its pin. */
  function openEvent(e, scrollToMap = false) {
    if (!map.current) return
    popup.current?.remove()
    const box = document.createElement('div')
    box.className = 'pop-card'
    const t = document.createElement('strong')
    t.textContent = e.title
    const w = document.createElement('div')
    w.className = 'pop-when'
    w.textContent = [e.placeName, formatWhen(e.startsAt)].filter(Boolean).join(' · ')
    const b = document.createElement('button')
    b.className = 'btn small'
    b.textContent = 'View details'
    b.addEventListener('click', () => navigate(`/events/${e.id}`))
    box.append(t, w, b)
    popup.current = new maplibregl.Popup({ offset: 20, closeButton: true, maxWidth: '240px' })
      .setLngLat([e.lng, e.lat])
      .setDOMContent(box)
      .addTo(map.current)
    map.current.flyTo({ center: [e.lng, e.lat], zoom: Math.max(map.current.getZoom(), 15), essential: true })
    if (scrollToMap) el.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  useEffect(() => {
    markers.current.forEach((m) => m.remove())
    markers.current = events.map((e) => {
      const node = document.createElement('button')
      node.className = `pin ${e.live ? 'live' : ''} ${e.verified ? 'verified' : ''}`
      node.addEventListener('click', () => openEvent(e))
      node.title = e.title
      return new maplibregl.Marker({ element: node }).setLngLat([e.lng, e.lat]).addTo(map.current)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [events])

  return (
    <>
      <PageHeader title="Live pulse" right={me && <button className="btn small" onClick={() => setAdding(true)}>Post event</button>} />
      <div className="map-wrap">
        <div className={`map ${!MAP_STYLE_URL && theme.resolved === 'dark' ? 'auto-dark' : ''}`}>
          <div ref={el} style={{ width: '100%', height: '100%' }} />
        </div>
      </div>
      <div className="chips">
        {[['all', 'All'], ['live', 'Live now'], ['upcoming', 'Upcoming']].map(([v, l]) => (
          <button key={v} className={`chip ${status === v ? 'on' : ''}`} onClick={() => setStatus(v)}>{l}</button>
        ))}
      </div>
      <ErrorNote message={error} onRetry={load} />
      {!loading && events.length === 0 && !error && <Empty title="Nothing happening nearby" hint="Spot something? Post it so others know." />}
      <div className="list">
        {events.map((e) => (
          <div key={e.id} className="card event-row clickable" onClick={() => openEvent(e, true)}>
            <div className="grow">
              <div className="row">
                {e.live && <span className="badge live">LIVE</span>}
                {e.verified && <span className="badge ok">Verified</span>}
              </div>
              <strong>{e.title}</strong>
              <div className="mu small-text">{[e.placeName, e.distanceKm != null && `${e.distanceKm.toFixed(1)} km away`, formatWhen(e.startsAt)].filter(Boolean).join(' · ')}</div>
              <div className="mu small-text">{e.confirmations} confirmed · tap to see on the map</div>
            </div>
            <Link to={`/events/${e.id}`} className="btn small ghost" onClick={(ev) => ev.stopPropagation()}>Details</Link>
          </div>
        ))}
      </div>
      {adding && <NewEvent center={center} onClose={() => setAdding(false)} onCreated={(ev) => { userMoved.current = true; setAdding(false); setStatus('all'); if (ev?.lat != null && ev?.lng != null) setCenter({ lat: ev.lat, lng: ev.lng }); else load() }} />}
    </>
  )
}
