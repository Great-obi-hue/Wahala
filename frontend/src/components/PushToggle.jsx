import { useState } from 'react'
import { disablePush, enablePush, needsHomeScreen, permission, pushSupported, storedToken } from '../push'

/** variant "card" (Settings) or "banner" (shown on the Notifications page until they decide). */
export default function PushToggle({ variant = 'card' }) {
  const [on, setOn] = useState(() => permission() === 'granted' && !!storedToken())
  const [perm, setPerm] = useState(permission())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!pushSupported()) return null
  const iosTab = needsHomeScreen()

  async function turnOn() {
    setBusy(true); setError('')
    try { await enablePush(); setOn(true) } catch (e) { setError(e.message) }
    setPerm(permission()); setBusy(false)
  }
  async function turnOff() {
    setBusy(true); setError('')
    await disablePush(); setOn(false); setBusy(false)
  }

  if (variant === 'banner' && (on || perm !== 'default' || iosTab)) return null

  const body = (
    <>
      <div className="grow">
        <strong>Push notifications</strong>
        <div className="mu small-text">
          {iosTab
            ? 'On iPhone, first add Wahala to your Home Screen (Share, then Add to Home Screen), then open it from there to turn this on.'
            : on
              ? 'On. You will be notified about comments, replies, messages and events, even when Wahala is closed.'
              : perm === 'denied'
                ? 'Blocked in your browser. Allow notifications for this site in the address bar settings, then come back.'
                : 'Get told when someone comments, replies or messages you, even when Wahala is closed.'}
        </div>
        {error && <div className="small-text err-text">{error}</div>}
      </div>
      {!iosTab && perm !== 'denied' && (
        <button className={`btn small ${on ? 'ghost' : ''}`} disabled={busy} onClick={on ? turnOff : turnOn}>
          {busy ? '…' : on ? 'Turn off' : 'Turn on'}
        </button>
      )}
    </>
  )
  return <div className={variant === 'banner' ? 'card push-row' : 'card form push-row'}>{body}</div>
}
