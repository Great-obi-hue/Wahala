import { useCallback, useEffect, useRef, useState } from 'react'

/** Calls fn now and then every `ms` while the tab is visible. */
export function usePolling(fn, ms, enabled = true) {
  const saved = useRef(fn)
  useEffect(() => {
    saved.current = fn
  })
  useEffect(() => {
    if (!enabled) return undefined
    const tick = () => {
      if (!document.hidden) saved.current()
    }
    tick()
    const id = setInterval(tick, ms)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [ms, enabled])
}

/** Cursor-paged lists ("older than this one"). loader(cursor) -> { content, nextCursor }. */
export function useCursorFeed(loader, deps) {
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const [items, setItems] = useState([])
  const [cursor, setCursor] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const generation = useRef(0)

  const load = useCallback(async (next) => {
    const g = ++generation.current
    setLoading(true)
    setError('')
    try {
      const page = await loaderRef.current(next)
      if (g !== generation.current) return
      setItems((prev) => (next ? [...prev, ...page.content] : page.content))
      setCursor(page.nextCursor || null)
    } catch (e) {
      if (g === generation.current) setError(e.message)
    } finally {
      if (g === generation.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    setItems([])
    setCursor(null)
    load(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return {
    items,
    setItems,
    loading,
    error,
    hasMore: !!cursor,
    loadMore: () => load(cursor),
    reload: () => load(null),
  }
}

/** Offset-paged lists (saved lessons, circles). loader(page) -> { content, last }. */
export function usePagedList(loader, deps) {
  const loaderRef = useRef(loader)
  loaderRef.current = loader
  const [items, setItems] = useState([])
  const [page, setPage] = useState(0)
  const [last, setLast] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const generation = useRef(0)

  const load = useCallback(async (p) => {
    const g = ++generation.current
    setLoading(true)
    setError('')
    try {
      const res = await loaderRef.current(p)
      if (g !== generation.current) return
      setItems((prev) => (p === 0 ? res.content : [...prev, ...res.content]))
      setPage(p)
      setLast(res.last)
    } catch (e) {
      if (g === generation.current) setError(e.message)
    } finally {
      if (g === generation.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    setItems([])
    load(0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { items, setItems, loading, error, hasMore: !last, loadMore: () => load(page + 1), reload: () => load(0) }
}
