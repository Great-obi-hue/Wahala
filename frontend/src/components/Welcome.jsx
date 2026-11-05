import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import Ankara from './Ankara.jsx'
import './welcome.css'

const key = (id) => `wahala.welcome.${id}`
const seen = (id) => { try { return !!localStorage.getItem(key(id)) } catch { return false } }
const markSeen = (id) => { try { localStorage.setItem(key(id), '1') } catch { /* ignore */ } }

/** Shown once, the first time a signed-in person opens Wahala on this device. */
export default function Welcome() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (me?.id && pathname !== '/about' && !seen(me.id)) setOpen(true)
  }, [me?.id, pathname])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [open])

  if (!open || !me) return null
  const done = (to) => { markSeen(me.id); setOpen(false); if (to) navigate(to) }

  return (
    <div className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="welcome-card">
        <Ankara height={18} />
        <div className="welcome-inner">
          <h2 id="welcome-title">Welcome to Wahala 💛</h2>
          <p className="welcome-lines">
            Your experiences matter.<br />Your mistakes can teach.<br />Your stories can help someone else.
          </p>
          <button className="btn" onClick={() => done('/about')}>Discover why we created Wahala</button>
          <button className="btn ghost" onClick={() => done('/')}>Explore Wahala</button>
          <button className="welcome-skip" onClick={() => done()}>Not now</button>
        </div>
      </div>
    </div>
  )
}
