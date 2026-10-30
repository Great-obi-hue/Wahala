export async function fetchStories(lesson) {
  const params = new URLSearchParams()
  if (lesson) params.set('lesson', lesson)
  const query = params.toString()

  const res = await fetch(`/api/stories${query ? `?${query}` : ''}`)
  if (!res.ok) throw new Error(`Could not load stories (${res.status})`)
  return res.json()
}