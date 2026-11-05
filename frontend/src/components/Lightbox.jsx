import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import './lightbox.css'

/** Cloudinary: ask for the file as a download (fallback). Other hosts: unchanged. */
function downloadUrl(url) {
  return url.includes('/upload/') ? url.replace('/upload/', '/upload/fl_attachment/') : url
}

function fileName(url) {
  const last = url.split('?')[0].split('/').pop() || 'wahala-photo'
  return /\.(jpe?g|png|webp|gif)$/i.test(last) ? last : `wahala-${last}.jpg`
}

/**
 * Full-screen viewer for a photo (or, later, a video).
 * type 'image' | 'video'. download=false hides the download button (profile photos).
 * Zoom: wheel, +/- buttons, double-tap, pinch. Drag to move when zoomed. Esc, backdrop or X closes.
 */
export default function Lightbox({ src, type = 'image', download = false, onClose }) {
  const [z, setZ] = useState(1)
  const [pos, setPos] = useState({ x: 0, y: 0 })
  const drag = useRef(null)
  const pinch = useRef(null)
  const last = useRef(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const key = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev }
  }, [onClose])

  const clamp = (v) => Math.min(5, Math.max(1, v))
  const zoomTo = (v) => { const n = clamp(v); setZ(n); if (n === 1) setPos({ x: 0, y: 0 }) }

  const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)

  function down(e) {
    if (e.pointerType === 'touch') return
    if (z > 1) drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }
  }
  function move(e) {
    if (drag.current) setPos({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })
  }
  function up() { drag.current = null }

  function ts(e) {
    if (e.touches.length === 2) pinch.current = { d: dist(e.touches), z }
    else if (e.touches.length === 1) {
      const now = Date.now()
      if (now - last.current < 280) { zoomTo(z > 1 ? 1 : 2.5); last.current = 0; return }
      last.current = now
      if (z > 1) drag.current = { x: e.touches[0].clientX - pos.x, y: e.touches[0].clientY - pos.y }
    }
  }
  function tm(e) {
    if (e.touches.length === 2 && pinch.current) zoomTo(pinch.current.z * (dist(e.touches) / pinch.current.d))
    else if (e.touches.length === 1 && drag.current && z > 1) {
      setPos({ x: e.touches[0].clientX - drag.current.x, y: e.touches[0].clientY - drag.current.y })
    }
  }
  function te() { pinch.current = null; drag.current = null }

  /** Saves the picture to the phone/computer without leaving the app. */
  async function save() {
    if (saving) return
    setSaving(true)
    try {
      const blob = await (await fetch(src)).blob()
      const file = new File([blob], fileName(src), { type: blob.type || 'image/jpeg' })
      // Phones: the share sheet has "Save Image". Computers: a normal download.
      if (navigator.canShare?.({ files: [file] }) && /iPhone|iPad|Android/i.test(navigator.userAgent)) {
        await navigator.share({ files: [file] })
      } else {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = file.name
        document.body.appendChild(a); a.click(); a.remove()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      }
    } catch (e) {
      if (e?.name !== 'AbortError') window.open(downloadUrl(src), '_blank', 'noopener') // last resort
    } finally {
      setSaving(false)
    }
  }

  const isVideo = type === 'video'
  return (
    <div className="lb" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="lb-bar" onClick={(e) => e.stopPropagation()}>
        {download && (
          <button className="lb-btn" onClick={save} disabled={saving} aria-label="Download" style={{ opacity: saving ? .6 : 1 }}>
            <Icon name="download" size={20} />
          </button>
        )}
        <button className="lb-btn" onClick={onClose} aria-label="Close"><Icon name="close" size={20} /></button>
      </div>
      <div
        className="lb-stage"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => !isVideo && zoomTo(z - e.deltaY / 400)}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}
        onTouchStart={ts} onTouchMove={tm} onTouchEnd={te}
      >
        {isVideo ? (
          <video className="lb-media" src={src} controls autoPlay playsInline />
        ) : (
          <img
            className="lb-media" src={src} alt="" draggable={false}
            style={{ transform: `translate(${pos.x}px, ${pos.y}px) scale(${z})`, cursor: z > 1 ? 'grab' : 'zoom-in' }}
            onDoubleClick={() => zoomTo(z > 1 ? 1 : 2.5)}
          />
        )}
      </div>
    </div>
  )
}
