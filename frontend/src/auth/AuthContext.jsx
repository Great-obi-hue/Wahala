import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AUTH_MODE } from '../config'
import { api, setAuthProvider } from '../api'
import { disablePush } from '../push'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

const DEV_KEY = 'wahala.devUserId'
const DEV_LIST = 'wahala.devUsers'

function readDevList() {
  try {
    return JSON.parse(localStorage.getItem(DEV_LIST) || '[]')
  } catch {
    return []
  }
}

/**
 * status: loading | anon | needs-profile | ready
 * dev mode: identity is a test user id stored in this browser (no real login).
 * firebase mode: identity is the Firebase login; the backend verifies the token.
 */
export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading')
  const [me, setMe] = useState(null)
  const [fbUser, setFbUser] = useState(null)
  const [authError, setAuthError] = useState('')
  const fb = useRef(null)

  const loadMe = useCallback(async () => {
    try {
      const profile = await api.get('/me')
      setMe(profile)
      setStatus('ready')
    } catch (e) {
      setMe(null)
      if (e.status === 401) {
        const haveIdentity = AUTH_MODE === 'firebase' ? !!fb.current?.auth.currentUser : !!localStorage.getItem(DEV_KEY)
        setStatus(AUTH_MODE === 'firebase' && haveIdentity ? 'needs-profile' : 'anon')
      } else {
        setAuthError(e.message)
        setStatus('anon')
      }
    }
  }, [])

  useEffect(() => {
    let unsub = () => {}
    if (AUTH_MODE === 'dev') {
      setAuthProvider(async () => {
        const id = localStorage.getItem(DEV_KEY)
        return id ? { 'X-User-Id': id } : {}
      })
      loadMe()
    } else {
      setAuthProvider(async () => {
        const token = fb.current ? await fb.current.currentToken() : null
        return token ? { Authorization: `Bearer ${token}` } : {}
      })
      import('./firebase').then((m) => {
        fb.current = m
        unsub = m.onAuth((u) => {
          setFbUser(u)
          if (u) loadMe()
          else {
            setMe(null)
            setStatus('anon')
          }
        })
      })
    }
    return () => unsub()
  }, [loadMe])

  const actions = useMemo(
    () => ({
      // ---- firebase ----
      googleSignIn: () => fb.current.googleSignIn(),
      emailSignIn: (e, p) => fb.current.emailSignIn(e, p),
      emailSignUp: (e, p) => fb.current.emailSignUp(e, p),
      resetPassword: (e) => fb.current.resetPassword(e),
      resendVerification: () => fb.current.resendVerification(),
      // ---- dev (test users) ----
      devUsers: readDevList,
      devSwitch: async (id) => {
        localStorage.setItem(DEV_KEY, id)
        setStatus('loading')
        await loadMe()
      },
      devCreate: async (displayName, city) => {
        const uid = `dev-${Math.random().toString(36).slice(2, 10)}`
        const created = await api.post('/users', { firebaseUid: uid, displayName, city: city || undefined })
        const list = readDevList().filter((u) => u.id !== created.id)
        list.push({ id: created.id, name: created.displayName })
        localStorage.setItem(DEV_LIST, JSON.stringify(list))
        localStorage.setItem(DEV_KEY, created.id)
        setStatus('loading')
        await loadMe()
      },
      // ---- both ----
      createProfile: async (displayName, city) => {
        await api.post('/users', { displayName, city: city || undefined })
        setStatus('loading')
        await loadMe()
      },
      signOut: async () => {
        if (AUTH_MODE === 'firebase') {
          await disablePush() // stop notifications for this person on this browser
          await fb.current.signOut()
        }
        else localStorage.removeItem(DEV_KEY)
        setMe(null)
        setStatus('anon')
      },
      deleteLogin: async () => {
        if (AUTH_MODE === 'firebase') await fb.current.deleteLogin()
        else localStorage.removeItem(DEV_KEY)
        setMe(null)
        setStatus('anon')
      },
      refreshMe: loadMe,
    }),
    [loadMe],
  )

  const value = { status, me, fbUser, authError, mode: AUTH_MODE, ...actions }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

/** Returns a function: call it before a signed-in-only action. It sends visitors to /login and returns false. */
export function useRequireLogin() {
  const { me } = useAuth()
  const navigate = useNavigate()
  return useCallback(() => {
    if (me) return true
    navigate('/login')
    return false
  }, [me, navigate])
}
