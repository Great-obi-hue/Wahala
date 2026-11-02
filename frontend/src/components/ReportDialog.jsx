import { useState } from 'react'
import { api } from '../api'
import { REPORT_REASONS } from '../config'
import { Modal } from './ui.jsx'

/** targetType: STORY | COMMENT | USER | EVENT | MESSAGE */
export default function ReportDialog({ targetType, targetId, onClose }) {
  const [reason, setReason] = useState('SPAM')
  const [details, setDetails] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  async function submit() {
    setBusy(true)
    setError('')
    try {
      await api.post('/reports', { targetType, targetId, reason, details: details || undefined })
      setDone(true)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title="Report" onClose={onClose}>
      {done ? (
        <>
          <p>Thanks. We will look at it. Enough reports hide it automatically.</p>
          <button className="btn" onClick={onClose}>Done</button>
        </>
      ) : (
        <>
          <div className="radio-list">
            {REPORT_REASONS.map(([v, l]) => (
              <label key={v} className="radio">
                <input type="radio" name="reason" checked={reason === v} onChange={() => setReason(v)} />
                {l}
              </label>
            ))}
          </div>
          <textarea placeholder="Anything else we should know? (optional)" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={500} />
          {error && <div className="error-note">{error}</div>}
          <button className="btn" disabled={busy} onClick={submit}>{busy ? 'Sending…' : 'Send report'}</button>
        </>
      )}
    </Modal>
  )
}
