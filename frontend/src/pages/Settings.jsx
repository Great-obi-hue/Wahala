import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, uploadMedia } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { setPref, useTheme } from '../theme'
import { friendlyAuthError } from '../auth/errors'
import PushToggle from '../components/PushToggle.jsx'
import { Avatar, Empty, ErrorNote, PageHeader } from '../components/ui.jsx'

const DM = [
  ['EVERYONE', 'Everyone can message me'],
  ['CIRCLES', 'Only people in my circles (others send a request)'],
  ['NOBODY', 'Nobody'],
]

export default function Settings() {
  const { me, refreshMe, signOut, deleteLogin, mode, fbUser, resendVerification, resetPassword } = useAuth()
  const navigate = useNavigate()
  const theme = useTheme()
  const [prof, setProf] = useState({ displayName: me?.displayName || '', city: me?.city || '', bio: me?.bio || '' })
  const [s, setS] = useState(null)
  const [blocked, setBlocked] = useState([])
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!me) return
    api.get('/me/settings').then(setS).catch((e) => setError(e.message))
    api.get('/me/blocks').then(setBlocked).catch(() => {})
    api.get('/admin/me').then((r) => setIsAdmin(!!r.admin)).catch(() => {})
  }, [me?.id])

  if (!me) return <Empty title="Log in to open settings"><Link className="btn" to="/login">Log in</Link></Empty>
  const flash = (t) => { setError(''); setNote(t); setTimeout(() => setNote(''), 3000) }

  async function saveProfile(e) {
    e.preventDefault(); setError('')
    try { await api.patch('/me', { displayName: prof.displayName.trim(), city: prof.city.trim() || undefined, bio: prof.bio }); await refreshMe(); flash('Profile saved') } catch (err) { setError(err.message) }
  }
  /** Phones open the share sheet; computers copy the link. */
  async function invite() {
    const url = window.location.origin
    const text = 'Join me on Wahala: real stories from Nigerian youth. Learn from their mistakes, not yours.'
    try {
      if (navigator.share) { await navigator.share({ title: 'Wahala', text, url }); return }
    } catch (e) {
      if (e?.name === 'AbortError') return
    }
    try { await navigator.clipboard.writeText(`${text} ${url}`); flash('Invite link copied. Paste it to your friends.') }
    catch { window.prompt('Copy this and send it to your friends', `${text} ${url}`) }
  }

  async function saveSettings(next) {
    setS(next); setError('')
    try { await api.put('/me/settings', next); flash('Saved') } catch (err) { setError(err.message) }
  }
  async function avatar(e) {
    const f = e.target.files?.[0]
    if (!f) return
    e.target.value = ''
    setError(''); setNote('Uploading photo…')
    try {
      const up = await uploadMedia('image', f)
      await api.patch('/me', { avatarUrl: up.url }); await refreshMe(); flash('Photo updated')
    } catch (err) { setNote(''); setError(err.message) }
  }
  async function unblock(u) {
    try { await api.del(`/users/${u.id}/block`); setBlocked((b) => b.filter((x) => x.id !== u.id)) } catch (err) { setError(err.message) }
  }
  async function logout() { await signOut(); navigate('/') }
  async function destroy() {
    if (!window.confirm('Delete your account and everything you posted? This cannot be undone.')) return
    try { await api.del('/me'); await deleteLogin(); navigate('/') }
    catch (err) { setError(friendlyAuthError(err) || err.message) }
  }

  return (
    <>
      <PageHeader title="Settings" back />
      {note && <div className="toast ok">{note}</div>}
      {error && <div className="toast err" onClick={() => setError('')}>{error}</div>}

      <div className="card form">
        <h3>Appearance</h3>
        <div className="seg">
          {[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([v, l]) => (
            <button key={v} type="button" className={theme.pref === v ? 'on' : ''} onClick={() => setPref(v)}>{l}</button>
          ))}
        </div>
        <p className="mu small-text">Auto follows your phone or computer setting.</p>
      </div>

      <PushToggle />

      {mode === 'firebase' && fbUser?.email && (
        <div className="card form">
          <h3>Account</h3>
          <div className="row">
            <span className="grow ellipsis">{fbUser.email}</span>
            {fbUser.emailVerified ? <span className="badge ok">Verified</span> : <span className="badge">Not verified</span>}
          </div>
          {!fbUser.emailVerified && (
            <button type="button" className="btn small ghost" onClick={async () => {
              try { await resendVerification(); flash('Verification email sent') } catch (err) { setError(friendlyAuthError(err)) }
            }}>Resend verification email</button>
          )}
          <button type="button" className="btn small ghost" onClick={async () => {
            try { await resetPassword(fbUser.email); flash('We emailed you a link to change your password') } catch (err) { setError(friendlyAuthError(err)) }
          }}>Change password (we email you a link)</button>
        </div>
      )}

      <form className="card form" onSubmit={saveProfile}>
        <h3>Profile</h3>
        <div className="row">
          <Avatar user={me} size={56} />
          <label className="btn small ghost">Change photo<input type="file" accept="image/*" hidden onChange={avatar} /></label>
        </div>
        <label>Display name</label>
        <input value={prof.displayName} onChange={(e) => setProf({ ...prof, displayName: e.target.value })} required maxLength={60} />
        <label>City</label>
        <input value={prof.city} onChange={(e) => setProf({ ...prof, city: e.target.value })} maxLength={60} />
        <label>Bio</label>
        <textarea rows={3} value={prof.bio} onChange={(e) => setProf({ ...prof, bio: e.target.value })} maxLength={300} />
        <button className="btn">Save profile</button>
      </form>

      {s && (
        <div className="card form">
          <h3>Who can message me</h3>
          {DM.map(([v, l]) => (
            <label key={v} className="radio"><input type="radio" checked={s.dmPolicy === v} onChange={() => saveSettings({ ...s, dmPolicy: v })} />{l}</label>
          ))}
          <h3>Notifications</h3>
          {[['notifyComments', 'Comments and replies'], ['notifyMessages', 'Messages'], ['notifyEvents', 'Events I posted']].map(([k, l]) => (
            <label key={k} className="radio"><input type="checkbox" checked={s[k]} onChange={(e) => saveSettings({ ...s, [k]: e.target.checked })} />{l}</label>
          ))}
        </div>
      )}

      <div className="card form">
        <h3>Blocked people</h3>
        {blocked.length === 0 && <p className="mu small-text">You have not blocked anyone.</p>}
        {blocked.map((u) => (
          <div key={u.id} className="row"><Avatar user={u} size={32} /><span className="grow">{u.displayName}</span><button className="btn small ghost" onClick={() => unblock(u)}>Unblock</button></div>
        ))}
      </div>

      <div className="card form">
        <h3>Legal and safety</h3>
        <div className="row wrap">
          <Link className="small-link" to="/about">About Wahala</Link>
          {isAdmin && <Link className="small-link" to="/admin">Admin: reports</Link>}
          <Link className="small-link" to="/terms">Terms</Link>
          <Link className="small-link" to="/privacy">Privacy</Link>
          <Link className="small-link" to="/public-data">What others can see</Link>
          <Link className="small-link" to="/guidelines">Guidelines</Link>
          <Link className="small-link" to="/safety">Events and safety</Link>
        </div>
      </div>

      <div className="card form">
        <h3>Invite friends</h3>
        <p className="mu small-text">Know someone who would learn from these stories? Send them the link.</p>
        <button className="btn" onClick={invite}>Invite friends</button>
      </div>

      <div className="card form">
        <h3>Help shape Wahala</h3>
        <p className="mu small-text">Suggest a feature or back one you want.</p>
        <Link className="btn ghost" to="/ideas">Open Ideas</Link>
      </div>

      <div className="card form">
        <button className="btn ghost" onClick={logout}>Log out</button>
        <button className="btn danger" onClick={destroy}>Delete my account</button>
      </div>
    </>
  )
}
