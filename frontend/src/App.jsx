import { useEffect, useState } from 'react'
import { fetchStories } from './api'
import StoryCard from './components/StoryCard'
import './App.css'

const LESSON_FILTERS = ['scam', 'money', 'transport', 'campus']

export default function App() {
  const [stories, setStories] = useState([])
  const [lesson, setLesson] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchStories(lesson)
      .then((data) => { if (!cancelled) setStories(data) })
      .catch((err) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [lesson])

  function changeLesson(next) {
    setLoading(true)
    setError(null)
    setLesson(next)
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Wahala</h1>
        <p>Real stories. Real lessons.</p>
      </header>

      <nav className="chips">
        <button className={lesson === null ? 'chip active' : 'chip'} onClick={() => changeLesson(null)}>
          All
        </button>
        {LESSON_FILTERS.map((tag) => (
          <button
            key={tag}
            className={lesson === tag ? 'chip active' : 'chip'}
            onClick={() => changeLesson(tag)}
          >
            {tag}
          </button>
        ))}
      </nav>

      <main>
        {loading && <p className="status">Loading stories...</p>}
        {error && <p className="status error">{error}</p>}
        {!loading && !error && stories.length === 0 && (
          <p className="status">No stories yet.</p>
        )}
        {!loading && !error && stories.map((story) => (
          <StoryCard key={story.id} story={story} />
        ))}
      </main>
    </div>
  )
}