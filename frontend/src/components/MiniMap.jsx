import { useEffect, useRef } from 'react'
import maplibregl from '../map'
import { MAP_STYLE_URL, mapStyleFor } from '../config'
import { useTheme } from '../theme'

/**
 * Map with the event pin. Pass route = { coords: [[lng, lat], ...] } and origin = { lat, lng }
 * to draw the way from the person's location to the event.
 */
export default function MiniMap({ lat, lng, live, verified, route, origin }) {
  const el = useRef(null)
  const map = useRef(null)
  const youRef = useRef(null)
  const routeRef = useRef(route)
  const theme = useTheme()
  const styleRef = useRef(mapStyleFor(theme.resolved))
  routeRef.current = route

  function drawRoute() {
    const m = map.current
    const r = routeRef.current
    if (!m || !m.isStyleLoaded()) return
    const data = { type: 'Feature', geometry: { type: 'LineString', coordinates: r ? r.coords : [] } }
    if (m.getSource('route')) {
      m.getSource('route').setData(data)
      return
    }
    m.addSource('route', { type: 'geojson', data })
    m.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.9 } })
    m.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#E04E2C', 'line-width': 5 } })
  }

  useEffect(() => {
    map.current = new maplibregl.Map({
      container: el.current,
      style: styleRef.current,
      center: [lng, lat],
      zoom: 15,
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
    const pin = document.createElement('div')
    pin.className = `pin ${live ? 'live' : ''} ${verified ? 'verified' : ''}`
    new maplibregl.Marker({ element: pin }).setLngLat([lng, lat]).addTo(map.current)
    map.current.on('style.load', drawRoute) // a theme switch wipes layers, so draw again
    return () => map.current.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng])

  useEffect(() => {
    const next = mapStyleFor(theme.resolved)
    if (map.current && next !== styleRef.current) {
      styleRef.current = next
      map.current.setStyle(next)
    }
  }, [theme.resolved])

  // route arrived (or was cleared)
  useEffect(() => {
    const m = map.current
    if (!m) return
    const go = () => {
      drawRoute()
      youRef.current?.remove()
      youRef.current = null
      if (route && origin) {
        const dot = document.createElement('div')
        dot.className = 'me-dot'
        youRef.current = new maplibregl.Marker({ element: dot }).setLngLat([origin.lng, origin.lat]).addTo(m)
        const b = new maplibregl.LngLatBounds()
        route.coords.forEach((c) => b.extend(c))
        m.fitBounds(b, { padding: 50, duration: 800, maxZoom: 16 })
      }
    }
    if (m.isStyleLoaded()) go()
    else m.once('load', go)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route])

  // The map lives in an inner div that React never re-classes (MapLibre adds its own classes to it).
  return (
    <div className={`mini-map ${route ? 'tall' : ''} ${!MAP_STYLE_URL && theme.resolved === 'dark' ? 'auto-dark' : ''}`}>
      <div ref={el} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}
