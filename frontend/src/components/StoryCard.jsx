function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export default function StoryCard({ story }) {
  const initial = story.authorName?.charAt(0).toUpperCase() ?? '?'

  return (
    <article className="story-card">
      <header className="story-header">
        <div className="avatar">{initial}</div>
        <div>
          <div className="author">{story.authorName}</div>
          <div className="time">{timeAgo(story.createdAt)}</div>
        </div>
        {story.lessonTag && <span className="tag">{story.lessonTag}</span>}
      </header>
      <p className="story-body">{story.body}</p>
      {story.mediaUrl && <img className="story-media" src={story.mediaUrl} alt="" />}
    </article>
  )
}