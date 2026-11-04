import { useState } from 'react'
import { LESSONS } from '../config'
import StoryList from '../components/StoryList.jsx'

export default function Feed() {
  const [lesson, setLesson] = useState('')
  const cats = [{ id: '', label: 'All' }, ...LESSONS]
  return (
    <>
      <div className="pills">
        {cats.map((c) => (
          <button key={c.id} className={`pill ${lesson === c.id ? 'on' : ''}`} onClick={() => setLesson(c.id)}>{c.label}</button>
        ))}
      </div>
      <StoryList path="/stories" params={{ lesson }} live />
    </>
  )
}
