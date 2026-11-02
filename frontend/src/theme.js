import { useEffect, useState } from 'react'

const KEY = 'wahala.theme' // 'auto' | 'light' | 'dark'

export function getPref() {
  try {
    return localStorage.getItem(KEY) || 'auto'
  } catch {
    return 'auto'
  }
}

export function resolve(pref) {
  if (pref === 'light' || pref === 'dark') return pref
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

export function applyTheme(pref) {
  const t = resolve(pref)
  document.documentElement.dataset.theme = t
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', t === 'light' ? '#FAFAFC' : '#09090F')
  return t
}

export function setPref(pref) {
  try {
    localStorage.setItem(KEY, pref)
  } catch {
    /* private mode: still works for this visit */
  }
  applyTheme(pref)
  window.dispatchEvent(new Event('wahala-theme'))
}

export function initTheme() {
  applyTheme(getPref())
  window.matchMedia?.('(prefers-color-scheme: light)').addEventListener?.('change', () => {
    if (getPref() === 'auto') {
      applyTheme('auto')
      window.dispatchEvent(new Event('wahala-theme'))
    }
  })
}

/** { pref, resolved } and re-renders when either changes. */
export function useTheme() {
  const read = () => ({ pref: getPref(), resolved: resolve(getPref()) })
  const [state, setState] = useState(read)
  useEffect(() => {
    const on = () => setState(read())
    window.addEventListener('wahala-theme', on)
    return () => window.removeEventListener('wahala-theme', on)
  }, [])
  return state
}
