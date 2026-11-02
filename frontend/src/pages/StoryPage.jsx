import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../auth/AuthContext.jsx'
import StoryCard from '../components/StoryCard.jsx'
import { ErrorNote, PageHeader, Spinner } from '../components/ui.jsx'

export default function StoryPage() {
  const { id } = useParams()
  const { me } = useAuth()
  const [story, setStory] = useState(null)
  const [error, setError] = useState('')
  const [gone, setGone] = useState(false)

  useEffect(() => {
    setStory(null)
    api.get(`/stories/${id}`).then(setStory).catch((e) => setError(e.message))
  }, [id, me?.id])

  return (
    <>
      <PageHeader title="Story" back />
      {gone && <p className="mu">This story was deleted.</p>}
      {!story && !error && <Spinner />}
      <ErrorNote message={error} />
      {story && !gone && <StoryCard story={story} startOpen onChange={setStory} onDeleted={() => setGone(true)} />}
    </>
  )
}
