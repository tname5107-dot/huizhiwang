import { useState, useEffect, useCallback, useRef } from 'react'

interface UseParallelFetchResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  refetch: () => void
}

/**
 * Fetches multiple URLs in parallel with Promise.all.
 * Returns a single loading/error state and typed result tuple.
 *
 * @example
 * const { data, loading, error, refetch } = useParallelFetch(
 *   ['/api/posts', '/api/trending', '/api/users'] as const,
 *   ([posts, trending, users]) => ({ posts, trending, users })
 * )
 */
export function useParallelFetch<T>(
  urls: (string | null)[],
  transform: (results: unknown[]) => T,
): UseParallelFetchResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const urlsKey = urls.filter(Boolean).join('|')

  const fetchAll = useCallback(() => {
    const validUrls = urls.filter((u): u is string => u !== null)
    if (validUrls.length === 0) return

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)

    Promise.all(
      validUrls.map(url =>
        fetch(url, { signal: controller.signal }).then(r => {
          if (!r.ok) throw new Error(`HTTP ${r.status} from ${url}`)
          return r.json()
        })
      )
    )
      .then(results => {
        if (!controller.signal.aborted) {
          setData(transform(results))
        }
      })
      .catch(err => {
        if (controller.signal.aborted) return
        console.error('useParallelFetch error:', err)
        setError(err.message || '加载失败')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
  }, [urlsKey])

  useEffect(() => {
    fetchAll()
    return () => abortRef.current?.abort()
  }, [fetchAll])

  return { data, loading, error, refetch: fetchAll }
}
