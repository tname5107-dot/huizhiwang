import { useState, useCallback, useRef } from 'react'

interface UseMutationOptions<TData, TVariables> {
  onSuccess?: (data: TData, vars: TVariables) => void
  onError?: (err: Error, vars: TVariables) => void
}

export function useMutation<TData, TVariables = void>(
  fn: (vars: TVariables) => Promise<TData>,
  options?: UseMutationOptions<TData, TVariables>,
) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<Error | null>(null)
  const fnRef = useRef(fn)
  const optsRef = useRef(options)
  fnRef.current = fn
  optsRef.current = options

  const mutate = useCallback(async (vars: TVariables) => {
    if (loading) return
    setLoading(true)
    setError(null)
    try {
      const result = await fnRef.current(vars)
      optsRef.current?.onSuccess?.(result, vars)
      return result
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err))
      setError(e)
      optsRef.current?.onError?.(e, vars)
      throw e
    } finally {
      setLoading(false)
    }
  }, [loading])

  return { loading, error, mutate }
}
