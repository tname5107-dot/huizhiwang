import { useState, useEffect, useCallback, useRef } from 'react'

interface UseFetchResult<T> {
  data: T | null
  loading: boolean
  error: string | null
  refetch: () => void
}

export function useFetch<T = unknown>(url: string | null): UseFetchResult<T> {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const urlRef = useRef(url)

  const fetchData = useCallback(() => {
    if (!url) return
    urlRef.current = url

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError(null)

    fetch(url, { signal: controller.signal })
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(json => {
        if (controller.signal.aborted) return
        setData(json)
        setLoading(false)
      })
      .catch(err => {
        if (controller.signal.aborted) return
        console.error(`useFetch error for ${urlRef.current}:`, err)
        setError(err.message || '加载失败')
        setLoading(false)
      })
  }, [url])

  useEffect(() => {
    fetchData()
    return () => abortRef.current?.abort()
  }, [fetchData])

  return { data, loading, error, refetch: fetchData }
}
