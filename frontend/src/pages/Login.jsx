import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext.jsx'
import { friendlyAuthError } from '../auth/errors'
import AuthShell from '../components/AuthShell.jsx'
import { ErrorNote } from '../components/ui.jsx'

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2045c0-.6381-.0573-1.2518-.1636-1.8409H9v3.4814h4.8436c-.2086 1.125-.8427 2.0782-1.7959 2.7164v2.2581h2.9087c1.7018-1.5668 2.6836-3.874 2.6836-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.4673-.806 5.9564-2.1805l-2.9087-2.2581c-.8059.54-1.8368.859-3.0477.859-2.344 0-4.3282-1.5831-5.0359-3.7104H.9574v2.3318C2.4382 15.9832 5.4818 18 9 18z" />
      <path fill="#FBBC05" d="M3.9641 10.71c-.18-.54-.2823-1.1168-.2823-1.71s.1023-1.17.2823-1.71V4.9582H.9573C.3477 6.1731 0 7.5477 0 9s.3477 2.8268.9573 4.0418L3.9641 10.71z" />
      <path fill="#EA4335" d="M9 3.5795c1.3214 0 2.5077.4541 3.4405 1.3459l2.5813-2.5814C13.4632.8918 11.426 0 9 0 5.4818 0 2.4382 2.0168.9573 4.9582L3.9641 7.29C4.6718 5.1627 6.6559 3.5795 9 3.5795z" />
    </svg>
  )
}

function ProfileSetup({ a }) {
  const [name, setName] = useState(a.fbUser?.displayName || '')
  const [city, setCity] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <form className="form" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setError('')
      try { await a.createProfile(name.trim(), city.trim()) } catch (err) { setError(err.message); setBusy(false) }
    }}>
      <h1>One last thing</h1>
      <p className="mu">Pick the name people will see on your stories. It does not have to be your real name.</p>
      <label>Display name</label>
      <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} autoFocus />
      <label>City (optional)</label>
      <input placeholder="e.g. Lagos" value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} />
      <ErrorNote message={error} />
      <button className="btn big" disabled={busy || name.trim().length < 2}>{busy ? 'Saving…' : 'Continue'}</button>
      <button type="button" className="linkish" onClick={a.signOut}>Use a different account</button>
    </form>
  )
}

function DevLogin({ a }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const users = a.devUsers()
  return (
    <div className="form">
      <h1>Test mode</h1>
      <p className="mu small-text">Real login is off. Set VITE_AUTH_MODE=firebase to turn it on.</p>
      {users.map((u) => <button key={u.id} className="btn ghost" onClick={() => a.devSwitch(u.id)}>{u.name}</button>)}
      <form className="form" onSubmit={async (e) => { e.preventDefault(); try { await a.devCreate(name.trim()) } catch (err) { setError(err.message) } }}>
        <input placeholder="New test person's name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} />
        <button className="btn">Create and log in</button>
      </form>
      <ErrorNote message={error || a.authError} />
    </div>
  )
}

export default function Login({ signup: startSignup = false }) {
  const a = useAuth()
  const navigate = useNavigate()
  const [signup, setSignup] = useState(startSignup)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (a.status === 'ready') navigate('/', { replace: true }) }, [a.status, navigate])

  const run = async (fn) => {
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError(friendlyAuthError(e)) } finally { setBusy(false) }
  }

  let body
  if (a.status === 'needs-profile') body = <ProfileSetup a={a} />
  else if (a.mode === 'dev') body = <DevLogin a={a} />
  else {
    body = (
      <div className="form">
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="mu">{signup ? 'Share a lesson. Save someone else from the same mistake.' : 'Log in to share lessons and join the conversation.'}</p>

        <button className="btn google" disabled={busy} onClick={() => run(a.googleSignIn)}>
          <GoogleG /> Continue with Google
        </button>
        <div className="or"><span>or use email</span></div>

        <form className="form" onSubmit={(e) => { e.preventDefault(); run(() => (signup ? a.emailSignUp(email.trim(), pw) : a.emailSignIn(email.trim(), pw))) }}>
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <div className="row between">
            <label htmlFor="pw">Password</label>
            {!signup && <Link to="/forgot" className="small-link">Forgot password?</Link>}
          </div>
          <div className="pw-wrap">
            <input id="pw" type={show ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} placeholder={signup ? 'At least 6 characters' : 'Your password'} value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} />
            <button type="button" className="pw-toggle" onClick={() => setShow((s) => !s)}>{show ? 'Hide' : 'Show'}</button>
          </div>
          <ErrorNote message={error || a.authError} />
          <button className="btn big" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Log in'}</button>
        </form>

        <p className="center-text mu">
          {signup ? 'Already have an account?' : 'New to Wahala?'}{' '}
          <button className="linkish bold" onClick={() => { setSignup((s) => !s); setError('') }}>{signup ? 'Log in' : 'Create an account'}</button>
        </p>
        {signup && (
          <p className="mu small-text center-text">
            By creating an account you agree to our <Link to="/terms" className="small-link">Terms</Link> and <Link to="/privacy" className="small-link">Privacy Policy</Link>.
          </p>
        )}
      </div>
    )
  }

  return (
    <AuthShell>
      {body}
      <p className="center-text"><button className="linkish" onClick={() => navigate('/')}>Just browsing</button></p>
    </AuthShell>
  )
}
