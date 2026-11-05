import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { useAuth, useRequireLogin } from '../auth/AuthContext.jsx'
import { timeAgo } from '../utils'
import Comments from './Comments.jsx'
import Icon from './Icon.jsx'
import Lightbox from './Lightbox.jsx'
import ReportDialog from './ReportDialog.jsx'
import { Avatar, TagPill } from './ui.jsx'

export default function StoryCard({ story, onChange, onDeleted, startOpen = false }) {
  const { me } = useAuth()
  const need = useRequireLogin()
  const navigate = useNavigate()
  const [open, setOpen] = useState(startOpen) // comments stay hidden until the icon is tapped
  const [menu, setMenu] = useState(false)
  const [report, setReport] = useState(false)
  const [error, setError] = useState('')
  const [pop, setPop] = useState(false)
  const [copied, setCopied] = useState(false)
  const [view, setView] = useState(false)
  const [nudge, setNudge] = useState(false) // "share this lesson" prompt after saving
  const mine = me && story.author?.id === me.id

  const patch = (p) => onChange?.({ ...story, ...p })

  async function toggle(kind) {
    if (!need()) return
    const on = kind === 'msm' ? story.mistakeSavedByMe : story.savedByMe
    const path = `/stories/${story.id}/${kind === 'msm' ? 'mistake-saved-me' : 'save'}`
    // optimistic
    if (kind === 'msm') patch({ mistakeSavedByMe: !on, mistakeSavedMeCount: story.mistakeSavedMeCount + (on ? -1 : 1) })
    else patch({ savedByMe: !on, savedCount: story.savedCount + (on ? -1 : 1) })
    try {
      const res = on ? await api.del(path) : await api.put(path)
      if (res) {
        if (kind === 'msm') patch({ mistakeSavedByMe: res.active, mistakeSavedMeCount: res.count })
        else patch({ savedByMe: res.active, savedCount: res.count })
      }
      if (kind !== 'msm' && !on) setNudge(true)
    } catch (e) {
      setError(e.message)
      if (kind === 'msm') patch({ mistakeSavedByMe: on, mistakeSavedMeCount: story.mistakeSavedMeCount })
      else patch({ savedByMe: on, savedCount: story.savedCount })
    }
  }

  function doubleTap() {
    setPop(true)
    setTimeout(() => setPop(false), 700)
    if (!story.mistakeSavedByMe) toggle('msm')
  }

  /** Phones open the share sheet (WhatsApp, X, Messages...). Computers copy the link. */
  async function share() {
    const url = `${window.location.origin}/story/${story.id}`
    const text = story.body.length > 110 ? story.body.slice(0, 107) + '...' : story.body
    try {
      if (navigator.share) {
        await navigator.share({ title: 'A lesson on Wahala', text, url })
        return
      }
    } catch (e) {
      if (e?.name === 'AbortError') return // they closed the share sheet
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  async function remove() {
    if (!window.confirm('Delete this story?')) return
    try {
      await api.del(`/stories/${story.id}`)
      onDeleted?.(story.id)
    } catch (e) {
      setError(e.message)
    }
    setMenu(false)
  }

  return (
    <article className="card story">
      <header className="story-head">
        <Link to={`/u/${story.author.id}`}><Avatar user={story.author} size={44} ring /></Link>
        <div className="grow">
          <Link to={`/u/${story.author.id}`} className="author">{story.author.displayName}</Link>
          <div className="mu small-text">{[story.author.city, timeAgo(story.createdAt)].filter(Boolean).join(' · ')}</div>
        </div>
        <TagPill tag={story.lessonTag} />
        <div className="rel">
          <button className="icon-btn" onClick={() => setMenu((m) => !m)} aria-label="More"><Icon name="dots" /></button>
          {menu && (
            <div className="menu" onMouseLeave={() => setMenu(false)}>
              <button onClick={() => { setMenu(false); navigate(`/story/${story.id}`) }}>Open</button>
              {mine ? (
                <button onClick={remove}>Delete</button>
              ) : (
                <button onClick={() => { setMenu(false); if (need()) setReport(true) }}>Report</button>
              )}
            </div>
          )}
        </div>
      </header>

      <p className="story-body">{story.body}</p>

      {story.mediaUrl && story.mediaType === 'IMAGE' && (
        <div className="story-media" onDoubleClick={doubleTap}>
          <img className="story-img" src={story.mediaThumbUrl || story.mediaUrl} alt="" loading="lazy" onClick={() => setView(true)} style={{ cursor: 'zoom-in' }} />
          {pop && <span className="pop"><Icon name="bulb" size={96} fill /></span>}
        </div>
      )}
      {view && <Lightbox src={story.mediaUrl} type="image" download onClose={() => setView(false)} />}
      {story.mediaUrl && story.mediaType === 'AUDIO' && (
        <audio className="story-audio" controls preload="none" src={story.mediaUrl} />
      )}

      <div className="actions">
        <button className={`act msm ${story.mistakeSavedByMe ? 'on' : ''}`} onClick={() => toggle('msm')}>
          <Icon name="bulb" size={20} fill={story.mistakeSavedByMe} />
          <span>Mistake saved me</span>
          <b>{story.mistakeSavedMeCount}</b>
        </button>
        <button className={`act ${open ? 'on-soft' : ''}`} onClick={() => setOpen((o) => !o)} aria-label="Comments" aria-expanded={open}>
          <Icon name="comment" size={20} />
          <b>{story.commentCount}</b>
        </button>
        <button className={`act ${story.savedByMe ? 'on' : ''}`} onClick={() => toggle('save')} aria-label="Save">
          <Icon name="save" size={20} fill={story.savedByMe} />
          <b>{story.savedCount}</b>
        </button>
        <button className={`act ${copied ? 'on' : ''}`} onClick={share} aria-label="Share">
          <Icon name="share" size={20} />
          {copied && <span>Link copied</span>}
        </button>
      </div>
      {nudge && story.savedByMe && (
        <div className="nudge">
          <span>Know someone who might need this lesson?</span>
          <button className="btn small" onClick={() => { share(); setNudge(false) }}>Share it with them</button>
          <button className="icon-btn" aria-label="Dismiss" onClick={() => setNudge(false)}><Icon name="close" size={16} /></button>
        </div>
      )}
      {error && <div className="error-note">{error}</div>}
      {open && <Comments storyId={story.id} onCountChange={(d) => patch({ commentCount: Math.max(0, story.commentCount + d) })} />}
      {report && <ReportDialog targetType="STORY" targetId={story.id} onClose={() => setReport(false)} />}
    </article>
  )
}
