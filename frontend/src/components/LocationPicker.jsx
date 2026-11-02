import { useEffect, useRef, useState } from 'react'
import maplibregl from '../map'
import { LAGOS, MAP_KEY, MAP_STYLE_URL, mapStyleFor } from '../config'
import { useTheme } from '../theme'

/** Search a place (Nigeria) or tap / drag the pin to choose the exact spot. */
async function searchPlaces(q, near) {
  if (MAP_KEY) {
    const u = `https://api.maptiler.com/geocoding/${encodeURIComponent(q)}.json?key=${MAP_KEY}&country=ng&limit=5&proximity=${near.lng},${near.lat}`
    const r = await fetch(u)
    if (!r.ok) throw new Error('Place search failed. Tap the map instead.')
    const j = await r.json()
    return (j.features || []).map((f) => ({ name: f.place_name, lng: f.center[0], lat: f.center[1] }))
  }
  const r = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&countrycodes=ng&limit=5`)
  if (!r.ok) throw new Error('Place search failed. Tap the map instead.')
  return (await r.json()).map((x) => ({ name: x.display_name, lng: parseFloat(x.lon), lat: parseFloat(x.lat) }))
}

export default function LocationPicker({ value, onChange }) {
  const el = useRef(null)
  const map = useRef(null)
  const marker = useRef(null)
  const emitted = useRef(null)
  const theme = useTheme()
  const styleRef = useRef(mapStyleFor(theme.resolved))
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const emit = (p) => {
    emitted.current = `${p.lat.toFixed(6)},${p.lng.toFixed(6)}`
    onChange(p)
  }

  useEffect(() => {
    map.current = new maplibregl.Map({
      container: el.current,
      style: styleRef.current,
      center: [value.lng, value.lat],
      zoom: 15,
      attributionControl: { compact: true },
    })
    map.current.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    const pin = document.createElement('div')
    pin.className = 'pin live'
    marker.current = new maplibregl.Marker({ element: pin, draggable: true }).setLngLat([value.lng, value.lat]).addTo(map.current)
    marker.current.on('dragend', () => {
      const p = marker.current.getLngLat()
      emit({ lat: p.lat, lng: p.lng })
    })
    map.current.on('click', (e) => {
      marker.current.setLngLat(e.lngLat)
      emit({ lat: e.lngLat.lat, lng: e.lngLat.lng })
    })
    return () => map.current.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The location changed from outside (search result, "use my location"): move the pin.
  useEffect(() => {
    const key = `${value.lat.toFixed(6)},${value.lng.toFixed(6)}`
    if (key === emitted.current) return
    marker.current?.setLngLat([value.lng, value.lat])
    map.current?.flyTo({ center: [value.lng, value.lat], zoom: 16 })
  }, [value.lat, value.lng])

  useEffect(() => {
    const next = mapStyleFor(theme.resolved)
    if (map.current && next !== styleRef.current) {
      styleRef.current = next
      map.current.setStyle(next)
    }
  }, [theme.resolved])

  async function search(e) {
    e?.preventDefault?.()
    if (!q.trim()) return
    setBusy(true); setError(''); setResults([])
    try {
      const r = await searchPlaces(q.trim(), value || LAGOS)
      setResults(r)
      if (r.length === 0) setError('No place found. Try another name, or tap the map.')
    } catch (err) {
      setError(err.message)
    } finally { setBusy(false) }
  }

  function pick(r) {
    setResults([]); setQ(r.name.split(',')[0])
    emitted.current = null
    onChange({ lat: r.lat, lng: r.lng, name: r.name })
  }

  return (
    <div className="picker">
      <div className="searchbar">
        <input
          placeholder="Search a place, e.g. UNILAG main gate"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') search(e) }}
        />
        <button type="button" className="btn small" disabled={busy} onClick={search}>{busy ? '…' : 'Search'}</button>
      </div>
      {error && <div className="mu small-text">{error}</div>}
      {results.length > 0 && (
        <div className="results">
          {results.map((r, i) => <button type="button" key={i} onClick={() => pick(r)}>{r.name}</button>)}
        </div>
      )}
      <div className={`picker-map ${!MAP_STYLE_URL && theme.resolved === 'dark' ? 'auto-dark' : ''}`}>
        <div ref={el} style={{ width: '100%', height: '100%' }} />
      </div>
      <div className="mu small-text">Tap the map or drag the red pin to the exact spot.</div>
    </div>
  )
}
