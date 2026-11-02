import { api } from './api'
import { AUTH_MODE, FIREBASE, VAPID_KEY } from './config'

const KEY = 'wahala.pushToken'

export const pushSupported = () =>
  AUTH_MODE === 'firebase' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

export const permission = () => ('Notification' in window ? Notification.permission : 'denied')

/** iPhones only allow notifications for sites added to the Home Screen. */
export function needsHomeScreen() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone
  return ios && !standalone
}

export function storedToken() {
  try { return localStorage.getItem(KEY) } catch { return null }
}
const store = (t) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY) } catch { /* ignore */ } }

async function register() {
  const q = new URLSearchParams({
    apiKey: FIREBASE.apiKey || '',
    projectId: FIREBASE.projectId || '',
    appId: FIREBASE.appId || '',
    messagingSenderId: FIREBASE.messagingSenderId || '',
  }).toString()
  const reg = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${q}`)
  await navigator.serviceWorker.ready
  return reg
}

async function fetchToken() {
  const reg = await register()
  const { getMessaging, getToken } = await import('firebase/messaging')
  const { app } = await import('./auth/firebase')
  return getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg })
}

/** Asks the browser for permission, then tells our server where to send this person's notifications. */
export async function enablePush() {
  if (!pushSupported()) throw new Error('This browser cannot show notifications.')
  if (!VAPID_KEY) throw new Error('Notifications are not set up yet (missing VAPID key).')
  const perm = await Notification.requestPermission()
  if (perm === 'denied') throw new Error('Notifications are blocked. Allow them in your browser settings for this site.')
  if (perm !== 'granted') throw new Error('Notifications were not allowed.')
  const token = await fetchToken()
  if (!token) throw new Error('Could not get a notification token. Try again.')
  await api.post('/me/push-token', { token })
  store(token)
  return token
}

export async function disablePush() {
  const token = storedToken()
  if (!token) return
  try { await api.del('/me/push-token', { params: { token } }) } catch { /* ignore */ }
  try {
    const { getMessaging, deleteToken } = await import('firebase/messaging')
    const { app } = await import('./auth/firebase')
    await deleteToken(getMessaging(app))
  } catch { /* ignore */ }
  store(null)
}

/** If permission was already given, quietly keep this browser registered for whoever is logged in. */
export async function syncPush() {
  if (!pushSupported() || !VAPID_KEY || permission() !== 'granted') return
  try {
    const token = await fetchToken()
    if (token && token !== storedToken()) {
      await api.post('/me/push-token', { token })
      store(token)
    }
  } catch { /* not fatal */ }
}
