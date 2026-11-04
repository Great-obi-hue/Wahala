export const AUTH_MODE = import.meta.env.VITE_AUTH_MODE === 'firebase' ? 'firebase' : 'dev'

export const FIREBASE = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
}
export const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY || ''

export const MAP_STYLE_URL = import.meta.env.VITE_MAP_STYLE_URL || ''
// Free, no sign-up, no key. Used when VITE_MAP_STYLE_URL is empty (we darken it with CSS).
export const DEFAULT_MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron'
/** The MapTiler key inside the style URL (used for place search). Empty if you use the free default map. */
export const MAP_KEY = (() => {
  try { return new URL(MAP_STYLE_URL).searchParams.get('key') || '' } catch { return '' }
})()
const MAP_STYLE_URL_LIGHT = import.meta.env.VITE_MAP_STYLE_URL_LIGHT || ''

/** Map style for the current theme. With a MapTiler dark URL we swap it for the matching light one automatically. */
export function mapStyleFor(theme) {
  if (!MAP_STYLE_URL) return DEFAULT_MAP_STYLE // positron is light; CSS darkens it in dark mode
  if (theme !== 'light') return MAP_STYLE_URL
  return MAP_STYLE_URL_LIGHT || MAP_STYLE_URL.replace('-dark', '-light')
}

export const LESSONS = [
  { id: 'relationships', label: 'Relationships', emoji: '💔' },
  { id: 'scam', label: 'Scam', emoji: '🚨' },
  { id: 'money', label: 'Money', emoji: '💸' },
  { id: 'transport', label: 'Transport', emoji: '🚌' },
  { id: 'campus', label: 'Campus', emoji: '🎓' },
  { id: 'random', label: 'Random', emoji: '🎲' },
]

export const LAGOS = { lat: 6.5244, lng: 3.3792 }

export const REPORT_REASONS = [
  ['SPAM', 'Spam'],
  ['SCAM', 'Scam or fraud'],
  ['HARASSMENT', 'Harassment or bullying'],
  ['SEXUAL', 'Sexual content'],
  ['VIOLENCE', 'Violence or threats'],
  ['FALSE_INFO', 'False information'],
  ['OTHER', 'Something else'],
]
