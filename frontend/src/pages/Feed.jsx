import { useState } from 'react'
import { Link } from 'react-router-dom'
import Ankara from '../components/Ankara.jsx'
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
      {/* {lesson === '' && (
        <Link to="/about" className="pinned">
          <Ankara height={12} />
          <div className="pinned-body">
            <span className="pinned-tag">📌 Pinned</span>
            <b>Why we created Wahala 💛</b>
            <span className="mu">Have you ever made a mistake you wish someone had warned you about? Read our story.</span>
          </div>
        </Link>
      )} */}
      <StoryList path="/stories" params={{ lesson }} live />
    </>
  )
}
