import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, uploadMedia } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { LESSONS } from '../config'
import { getPosition } from '../utils'
import Icon from '../components/Icon.jsx'
import VoiceRecorder from '../components/VoiceRecorder.jsx'
import { Empty, ErrorNote, PageHeader } from '../components/ui.jsx'
import { Link } from 'react-router-dom'

export default function Post() {
  const { me } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const eventId = params.get('event') || undefined
  const [body, setBody] = useState('')
  const [tag, setTag] = useState('money')
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [voice, setVoice] = useState({ blob: null, secs: 0 })
  const [circles, setCircles] = useState([])
  const [circleId, setCircleId] = useState(params.get('circle') || '')
  const [withLocation, setWithLocation] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!me) return
    api.get('/circles', { params: { size: 50 } }).then((r) => setCircles(r.content.filter((c) => c.joined))).catch(() => {})
  }, [me])

  if (!me) return <Empty title="Log in to share a lesson"><Link className="btn" to="/login">Log in</Link></Empty>

  function pickPhoto(e) {
    const f = e.target.files?.[0]
    if (!f) return
    if (f.size > 8 * 1024 * 1024) return setError('That photo is too big. Pick one under 8 MB.')
    setError('')
    setVoice({ blob: null, secs: 0 })
    setPhoto(f)
    setPreview(URL.createObjectURL(f))
  }

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      let media = {}
      if (photo) {
        const up = await uploadMedia('image', photo)
        media = { mediaUrl: up.url, mediaType: 'IMAGE' }
      } else if (voice.blob) {
        const file = new File([voice.blob], 'voice.webm', { type: voice.blob.type })
        const up = await uploadMedia('audio', file)
        media = { mediaUrl: up.url, mediaType: 'AUDIO', mediaDurationSeconds: Math.min(60, up.duration || voice.secs) }
      }
      let loc = {}
      if (withLocation) {
        const p = await getPosition()
        loc = { lat: p.lat, lng: p.lng }
      }
      const s = await api.post('/stories', { body: body.trim(), lessonTag: tag, circleId: circleId || undefined, eventId, ...media, ...loc })
      navigate(`/story/${s.id}`, { replace: true })
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Share a lesson" back />
      <form className="card form" onSubmit={submit}>
        <label>What happened, and what did you learn?</label>
        <textarea rows={6} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} required
          placeholder="I paid a stranger for a ticket before seeing it. Never again, because…" />
        <div className="mu small-text right">{body.length}/2000</div>

        <label>Category</label>
        <div className="chips wrap">
          {LESSONS.map((l) => (
            <button type="button" key={l.id} className={`chip ${tag === l.id ? 'on' : ''}`} onClick={() => setTag(l.id)}>{l.label}</button>
          ))}
        </div>

        <label>Add a photo or a voice note (optional)</label>
        <div className="row wrap">
          <label className="btn ghost file-btn">
            <Icon name="image" size={18} /> {photo ? 'Change photo' : 'Add photo'}
            <input type="file" accept="image/*" hidden onChange={pickPhoto} />
          </label>
          {!photo && <VoiceRecorder onChange={(blob, secs) => setVoice({ blob, secs })} />}
        </div>
        {preview && (
          <div className="preview">
            <img src={preview} alt="" />
            <button type="button" className="btn small ghost" onClick={() => { setPhoto(null); setPreview('') }}>Remove</button>
          </div>
        )}

        {circles.length > 0 && !eventId && (
          <>
            <label>Post to a circle (optional)</label>
            <select value={circleId} onChange={(e) => setCircleId(e.target.value)}>
              <option value="">Everyone</option>
              {circles.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </>
        )}
        {eventId && <p className="mu small-text">This story will be attached to the event you came from.</p>}

        <label className="radio">
          <input type="checkbox" checked={withLocation} onChange={(e) => setWithLocation(e.target.checked)} />
          Tag where this happened (uses your current location)
        </label>

        <ErrorNote message={error} />
        <button className="btn big" disabled={busy || !body.trim()}>{busy ? 'Posting…' : 'Post'}</button>
      </form>
    </>
  )
}
