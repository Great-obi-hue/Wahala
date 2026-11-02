import { useNavigate } from 'react-router-dom'
import { LESSONS } from '../config'
import { avatarColors, initial } from '../utils'
import Icon from './Icon.jsx'

/** The wax-print dot that ends the wordmark (and the exclamation mark in the app icon). */
export function WaxDot() {
  return (
    <svg className="wax" viewBox="-20 -20 40 40" aria-hidden="true">
      <circle r="17" style={{ fill: '#E04E2C' }} />
      <circle r="11.5" style={{ fill: 'var(--logo-edge)' }} />
      <circle r="7" style={{ fill: '#F4B73F' }} />
    </svg>
  )
}

/** Wordmark: wahala + wax dot. dark = always light text (for the dark brand panel). */
export function Logo({ size = 28, onClick, dark = false }) {
  return (
    <span className={`logo ${dark ? 'on-dark' : ''}`} style={{ fontSize: size }} onClick={onClick} aria-label="Wahala">
      wahala<WaxDot />
    </span>
  )
}

/** App icon: the exclamation mark ("wahala" means trouble) ending in a wax dot. */
export function LogoMark({ size = 40, className = '', onClick }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 200 200" onClick={onClick} aria-label="Wahala">
      <rect width="200" height="200" rx="46" fill="#E04E2C" />
      <rect x="82" y="30" width="36" height="92" rx="18" fill="#FBF6EE" />
      <g transform="translate(100,160)">
        <circle r="21" fill="#FBF6EE" />
        <circle r="14" fill="#E04E2C" />
        <circle r="8" fill="#F4B73F" />
      </g>
    </svg>
  )
}

/** ring = the gradient "story ring" around the photo. */
export function Avatar({ user, size = 40, ring = false }) {
  const [bg, fg] = avatarColors(user?.id || user?.displayName || '')
  const inner = size - (ring ? 8 : 0)
  const style = { width: inner, height: inner, background: bg, color: fg, fontSize: inner * 0.42 }
  const face = user?.avatarUrl ? (
    <img className="avatar" style={style} src={user.avatarUrl} alt="" />
  ) : (
    <span className="avatar" style={style}>{initial(user?.displayName)}</span>
  )
  if (!ring) return face
  return <span className="ring" style={{ width: size, height: size }}>{face}</span>
}

export function TagPill({ tag }) {
  if (!tag) return null
  const key = String(tag).toLowerCase()
  const l = LESSONS.find((x) => x.id === key)
  return <span className={`tag t-${l ? key : 'x'}`}>{l ? l.label : tag}</span>
}

export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function Empty({ title, hint, children }) {
  return (
    <div className="empty">
      <strong>{title}</strong>
      {hint && <p>{hint}</p>}
      {children}
    </div>
  )
}

export function ErrorNote({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="error-note">
      {message}
      {onRetry && (
        <button className="btn small ghost" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

export function PageHeader({ title, back, right }) {
  const navigate = useNavigate()
  return (
    <div className="page-head">
      {back && (
        <button className="icon-btn" aria-label="Back" onClick={() => navigate(-1)}>
          <Icon name="back" />
        </button>
      )}
      <h1>{title}</h1>
      <div className="grow" />
      {right}
    </div>
  )
}

export function Spinner() {
  return <div className="spinner" aria-label="Loading" />
}
