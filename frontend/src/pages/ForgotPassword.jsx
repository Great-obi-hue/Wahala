import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { friendlyAuthError } from '../auth/errors'
import AuthShell from '../components/AuthShell.jsx'
import { ErrorNote } from '../components/ui.jsx'

export default function ForgotPassword() {
  const a = useAuth()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      await a.resetPassword(email.trim())
      setSent(true)
    } catch (err) {
      // For privacy we do not reveal whether an account exists.
      if (err?.code === 'auth/user-not-found') setSent(true)
      else setError(friendlyAuthError(err))
    } finally { setBusy(false) }
  }

  return (
    <AuthShell>
      {a.mode === 'dev' ? (
        <div className="form"><h1>Forgot password</h1><p className="mu">Password reset works once real login is on (VITE_AUTH_MODE=firebase).</p></div>
      ) : sent ? (
        <div className="form">
          <h1>Check your email</h1>
          <p className="mu">If an account exists for <b>{email}</b>, we have sent a link to reset your password. It can take a minute. Check your spam folder too.</p>
          <Link className="btn big" to="/login">Back to log in</Link>
          <button className="linkish" onClick={() => setSent(false)}>Use a different email</button>
        </div>
      ) : (
        <form className="form" onSubmit={submit}>
          <h1>Forgot your password?</h1>
          <p className="mu">Enter your email and we will send you a link to choose a new one.</p>
          <label htmlFor="e">Email</label>
          <input id="e" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          <ErrorNote message={error} />
          <button className="btn big" disabled={busy || !email.trim()}>{busy ? 'Sending…' : 'Send reset link'}</button>
          <p className="center-text"><Link to="/login" className="small-link">Back to log in</Link></p>
        </form>
      )}
    </AuthShell>
  )
}
