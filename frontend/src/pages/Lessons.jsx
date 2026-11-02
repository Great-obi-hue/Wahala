import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import { usePagedList } from '../hooks'
import StoryCard from '../components/StoryCard.jsx'
import StoryList from '../components/StoryList.jsx'
import { Empty, ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'
import { LESSONS } from '../config'

function Saved() {
  const list = usePagedList((p) => api.get('/me/saved', { params: { page: p, size: 15 } }), [])
  return (
    <div className="story-list">
      {list.items.map((s) => (
        <StoryCard key={s.id} story={{ ...s, savedByMe: true }}
          onChange={(n) => list.setItems((l) => l.map((x) => (x.id === n.id ? n : x)))} />
      ))}
      {list.loading && <Spinner />}
      <ErrorNote message={list.error} onRetry={list.reload} />
      {!list.loading && list.items.length === 0 && !list.error && (
        <Empty title="No saved lessons yet" hint="Tap the bookmark on any story to keep it here." />
      )}
      {list.hasMore && !list.loading && <button className="btn ghost center" onClick={list.loadMore}>Load more</button>}
    </div>
  )
}

export default function Lessons() {
  const { me } = useAuth()
  const [tab, setTab] = useState(me ? 'saved' : 'browse')
  const [lesson, setLesson] = useState('money')
  return (
    <>
      <PageHeader title="Lessons" />
      <div className="tabs">
        <button className={tab === 'saved' ? 'on' : ''} onClick={() => setTab('saved')}>Saved</button>
        <button className={tab === 'browse' ? 'on' : ''} onClick={() => setTab('browse')}>Browse</button>
      </div>
      {tab === 'saved' ? (
        me ? <Saved /> : <Empty title="Log in to see saved lessons"><Link className="btn" to="/login">Log in</Link></Empty>
      ) : (
        <>
          <div className="chips">
            {LESSONS.map((l) => (
              <button key={l.id} className={`chip ${lesson === l.id ? 'on' : ''}`} onClick={() => setLesson(l.id)}>{l.label}</button>
            ))}
          </div>
          <StoryList path="/stories" params={{ lesson }} />
        </>
      )}
    </>
  )
}
