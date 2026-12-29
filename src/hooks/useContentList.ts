import { useState, useEffect, useCallback } from 'react'

interface UseContentListOptions {
  baseUrl: string
  /** URL 参数中分类字段名，不同模块不同 (type, category) */
  categoryKey?: string
}

interface UseContentListResult<T> {
  items: T[]
  loading: boolean
  error: string | null
  search: string
  setSearch: (s: string) => void
  sort: string
  setSort: (s: string) => void
  time: string
  setTime: (t: string) => void
  category: string
  setCategory: (c: string) => void
  refetch: () => void
}

export function useContentList<T>(
  { baseUrl, categoryKey = 'type' }: UseContentListOptions,
): UseContentListResult<T> {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [time, setTime] = useState('all')
  const [category, setCategory] = useState('all')
  const [items, setItems] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(() => {
    setLoading(true)
    setError(null)
    const params = new URLSearchParams()
    if (category !== 'all') params.set(categoryKey, category)
    if (search) params.set('search', search)
    params.set('sort', sort)
    params.set('time', time)
    fetch(`${baseUrl}?${params}`)
      .then(r => r.json())
      .then(data => setItems(Array.isArray(data) ? data : (data.items || [])))
      .catch(err => {
        console.error(`useContentList(${baseUrl}):`, err)
        setError('加载失败，请稍后重试')
      })
      .finally(() => setLoading(false))
  }, [baseUrl, categoryKey, category, search, sort, time])

  useEffect(() => { fetchData() }, [fetchData])

  return {
    items, loading, error,
    search, setSearch,
    sort, setSort,
    time, setTime,
    category, setCategory,
    refetch: fetchData,
  }
}
