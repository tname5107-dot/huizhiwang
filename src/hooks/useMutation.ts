import { useState, useCallback, useRef } from 'react'

export function useMutation<T>(fn: () => Promise<T>) {
  const [loading, setLoading] = useState(false)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const mutate = useCallback(async () => {
    if (loading) return
    setLoading(true)
    try {
      const result = await fnRef.current()
      return result
    } finally {
      setLoading(false)
    }
  }, [loading])

  return { loading, mutate }
}
