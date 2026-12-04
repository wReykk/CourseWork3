import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'

/** Re-renders when a model (player, editor, library…) reports a change; `read` must return a stable value. */
export function useModel<T>(subscribe: (cb: () => void) => () => void, read: () => T): T {
  return useSyncExternalStore(subscribe, read, read)
}

export interface Loaded<T> {
  data: T | null
  error: unknown
  loading: boolean
  reload(): void
}

/**
 * Loads data when the component appears and whenever `deps` change. A result belongs to the request that
 * produced it, so while a newer request runs the component shows "loading" and late answers are ignored.
 */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]): Loaded<T> {
  const [tick, setTick] = useState(0)
  const key = JSON.stringify([...deps, tick])
  const [result, setResult] = useState<{ key: string; data: T | null; error: unknown } | null>(null)
  const loadRef = useRef(load)

  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let alive = true
    loadRef
      .current()
      .then((data) => alive && setResult({ key, data, error: null }))
      .catch((error: unknown) => alive && setResult({ key, data: null, error }))
    return () => {
      alive = false
    }
  }, [key])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  const fresh = result?.key === key
  return { data: fresh ? result.data : null, error: fresh ? result.error : null, loading: !fresh, reload }
}

/** `value`, but only after it stopped changing for `ms` (search as you type). */
export function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(timer)
  }, [value, ms])
  return settled
}
