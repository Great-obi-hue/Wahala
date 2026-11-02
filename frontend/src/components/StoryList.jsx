import { useEffect } from 'react'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { useCursorFeed } from '../hooks'
import StoryCard from './StoryCard.jsx'
import { Empty, ErrorNote, Spinner } from './ui.jsx'

/**
 * path: '/stories' or '/stories/user/ID' ... ; params: extra query params.
 * Fetches anonymously first (cacheable), then asks /my-state for this person's taps.
 */
export default function StoryList({ path = '/stories', params, deps = [], empty }) {
  const { me } = useAuth()
  const feed = useCursorFeed(
    (cursor) => api.get(path, { anon: true, params: { ...params, cursor, size: 15 } }),
    [path, JSON.stringify(params), ...deps],
  )
  const { items, setItems } = feed

  // Layer the viewer's own state on top of whatever has not been decorated yet.
  const missing = me ? items.filter((s) => s._state === undefined).map((s) => s.id) : []
  const key = missing.join(',')
  useEffect(() => {
    if (!me || missing.length === 0) return
    let cancelled = false
    api.post('/stories/my-state', { ids: missing.slice(0, 100) }).then((st) => {
      if (cancelled) return
      setItems((list) =>
        list.map((s) => (st[s.id] ? { ...s, ...st[s.id], _state: true } : missing.includes(s.id) ? { ...s, _state: true } : s)),
      )
    }).catch(() => {})
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, me?.id])

  return (
    <div className="story-list">
      {items.map((s) => (
        <StoryCard
          key={s.id}
          story={s}
          onChange={(n) => setItems((l) => l.map((x) => (x.id === n.id ? n : x)))}
          onDeleted={(id) => setItems((l) => l.filter((x) => x.id !== id))}
        />
      ))}
      {feed.loading && <Spinner />}
      <ErrorNote message={feed.error} onRetry={feed.reload} />
      {!feed.loading && !feed.error && items.length === 0 && (empty || <Empty title="Nothing here yet" hint="Be the first to share a lesson." />)}
      {feed.hasMore && !feed.loading && <button className="btn ghost center" onClick={feed.loadMore}>Load more</button>}
    </div>
  )
}
