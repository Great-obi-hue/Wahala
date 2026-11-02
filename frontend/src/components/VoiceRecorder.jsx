import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { formatSeconds } from '../utils'

const MAX = 60

/** Records up to 60 s. onChange(blob|null, seconds). */
export default function VoiceRecorder({ onChange }) {
  const [state, setState] = useState('idle') // idle | recording | done
  const [secs, setSecs] = useState(0)
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const rec = useRef(null)
  const chunks = useRef([])
  const timer = useRef(null)
  const stream = useRef(null)
  const secsRef = useRef(0)

  useEffect(() => () => {
    clearInterval(timer.current)
    stream.current?.getTracks().forEach((t) => t.stop())
  }, [])

  async function start() {
    setError('')
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError('Allow microphone access to record a voice note.')
      return
    }
    chunks.current = []
    const r = new MediaRecorder(stream.current)
    r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data)
    r.onstop = () => {
      stream.current.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' })
      setUrl(URL.createObjectURL(blob))
      setState('done')
      onChange(blob, secsRef.current)
    }
    rec.current = r
    r.start()
    secsRef.current = 0
    setSecs(0)
    setState('recording')
    timer.current = setInterval(() => {
      secsRef.current += 1
      setSecs(secsRef.current)
      if (secsRef.current >= MAX) stop()
    }, 1000)
  }

  function stop() {
    clearInterval(timer.current)
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop()
  }

  function discard() {
    setUrl('')
    setState('idle')
    setSecs(0)
    onChange(null, 0)
  }

  return (
    <div className="voice">
      {state === 'idle' && (
        <button type="button" className="btn ghost" onClick={start}>
          <Icon name="mic" size={18} /> Record voice note
        </button>
      )}
      {state === 'recording' && (
        <button type="button" className="btn danger" onClick={stop}>
          <Icon name="stop" size={18} /> Stop · {formatSeconds(secs)} / {formatSeconds(MAX)}
        </button>
      )}
      {state === 'done' && (
        <div className="voice-done">
          <audio controls src={url} />
          <button type="button" className="btn small ghost" onClick={discard}>Remove</button>
        </div>
      )}
      {error && <div className="error-note">{error}</div>}
    </div>
  )
}
