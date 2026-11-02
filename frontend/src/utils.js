export function timeAgo(iso) {
  if (!iso) return ''
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h} hr${h > 1 ? 's' : ''} ago`
  const d = Math.floor(h / 24)
  if (d < 7) return `${d} day${d > 1 ? 's' : ''} ago`
  return new Date(iso).toLocaleDateString()
}

export function formatWhen(iso) {
  return new Date(iso).toLocaleString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

const PALETTE = [
  ['#2F4A3A', '#BFF0D2'],
  ['#2F3A4A', '#BFD6F0'],
  ['#4A3A2F', '#F0D6BF'],
  ['#4A2F44', '#F0BFE6'],
  ['#3A2F4A', '#D6BFF0'],
]

export function avatarColors(id = '') {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

export function initial(name = '') {
  return (name.trim()[0] || '?').toUpperCase()
}

export function formatSeconds(s) {
  const m = Math.floor(s / 60)
  return `${m}:${String(s % 60).padStart(2, '0')}`
}

/** "2026-11-01T10:30" in the browser's local time -> ISO string in UTC. */
export function localInputToIso(value) {
  return new Date(value).toISOString()
}

export function defaultLocalInput(minutesFromNow = 0) {
  const d = new Date(Date.now() + minutesFromNow * 60000)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}

/** Ask the browser for the person's position. Resolves {lat, lng} or rejects with a readable message. */
export function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Your browser cannot share location.'))
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => reject(new Error('We could not get your location. Allow location access and try again.')),
      { enableHighAccuracy: true, timeout: 12000 },
    )
  })
}

export function clockTime(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function dayLabel(iso) {
  const d = new Date(iso)
  const today = new Date()
  const yest = new Date(Date.now() - 86400000)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === yest.toDateString()) return 'Yesterday'
  return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })
}
