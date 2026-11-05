import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePolling } from '../hooks'
import { syncPush } from '../push'
import Icon from './Icon.jsx'
import Welcome from './Welcome.jsx'
import { Avatar, Logo, LogoMark } from './ui.jsx'

const NAV = [
  { to: '/', icon: 'home', label: 'Feed', end: true },
  { to: '/lessons', icon: 'book', label: 'Lessons' },
  { to: '/pulse', icon: 'pin', label: 'Pulse' },
  { to: '/circles', icon: 'users', label: 'Circles' },
  { to: '/chat', icon: 'chat', label: 'Chats', badge: 'chat', auth: true },
  { to: '/notifications', icon: 'bell', label: 'Alerts', badge: 'bell', auth: true },
  { to: '/ideas', icon: 'bulb', label: 'Ideas', auth: true },
  { to: '/me', icon: 'user', label: 'Me' },
]

export default function Layout() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const inThread = /^\/chat\/.+/.test(pathname) // WhatsApp-style full screen chat
  const [counts, setCounts] = useState({ bell: 0, chat: 0 })

  usePolling(
    async () => {
      try {
        const [b, c] = await Promise.all([api.get('/notifications/unread-count'), api.get('/conversations/unread-count')])
        setCounts({ bell: b.count ?? Object.values(b)[0] ?? 0, chat: c.count ?? Object.values(c)[0] ?? 0 })
      } catch {
        /* ignore */
      }
    },
    30000,
    !!me,
  )

  useEffect(() => {
    if (me) syncPush()
  }, [me?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const Badge = ({ n }) => (n > 0 ? <i className="dot">{n > 9 ? '9+' : n}</i> : null)

  return (
    <div className={`shell ${inThread ? 'in-thread' : ''}`}>
      <aside className="sidebar">
        <Logo onClick={() => navigate('/')} />
        <LogoMark size={42} className="rail-mark" onClick={() => navigate('/')} />
        <nav>
          {NAV.filter((n) => !n.auth || me).map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className="nav-item">
              <span className="nav-icon">
                <Icon name={n.icon} />
                {n.badge && <Badge n={counts[n.badge]} />}
              </span>
              <span className="nav-label">{n.label}</span>
            </NavLink>
          ))}
        </nav>
        <button className="btn post-btn" onClick={() => navigate('/post')}>
          <Icon name="plus" size={18} /> <span className="nav-label">Share a lesson</span>
        </button>
        <div className="grow" />
        {me ? (
          <NavLink to="/settings" className="nav-item me-chip">
            <Avatar user={me} size={34} ring />
            <span className="nav-label">{me.displayName}</span>
          </NavLink>
        ) : (
          <button className="btn ghost" onClick={() => navigate('/login')}>
            <span className="nav-label">Log in</span>
            <span className="only-rail"><Icon name="user" size={18} /></span>
          </button>
        )}
      </aside>

      <Welcome />
      <main className="main">
        <header className="topbar">
          <Logo size={26} onClick={() => navigate('/')} />
          <div className="grow" />
          {me ? (
            <>
              <NavLink to="/chat" className="icon-btn rel" aria-label="Chats">
                <Icon name="chat" />
                <Badge n={counts.chat} />
              </NavLink>
              <NavLink to="/notifications" className="icon-btn rel" aria-label="Notifications">
                <Icon name="bell" />
                <Badge n={counts.bell} />
              </NavLink>
              <NavLink to="/me" className="icon-btn top-me" aria-label="Your profile"><Avatar user={me} size={30} /></NavLink>
            </>
          ) : (
            <button className="btn small" onClick={() => navigate('/login')}>Log in</button>
          )}
        </header>
        <div className="content">
          <Outlet />
        </div>
      </main>

      <nav className="tabbar">
        <NavLink to="/" end className="tab"><Icon name="home" /><span>Feed</span></NavLink>
        <NavLink to="/lessons" className="tab"><Icon name="book" /><span>Lessons</span></NavLink>
        <button className="tab-plus" aria-label="Share a lesson" onClick={() => navigate('/post')}><Icon name="plus" size={26} /></button>
        <NavLink to="/pulse" className="tab"><Icon name="pin" /><span>Pulse</span></NavLink>
        <NavLink to="/circles" className="tab"><Icon name="users" /><span>Circles</span></NavLink>
      </nav>
    </div>
  )
}
