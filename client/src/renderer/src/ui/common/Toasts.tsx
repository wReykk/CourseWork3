import { useEffect } from 'react'
import { useAppState, useServices } from '@renderer/store/services'
import type { Toast } from '@renderer/store/appStore'
import { uk } from '../strings'

const TOAST_MS = 6000

/** Messages for the user (errors, results of actions), bottom right; each disappears after a few seconds. */
export function Toasts() {
  const toasts = useAppState((s) => s.toasts)
  return (
    <div className="toasts">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  )
}

function ToastItem({ toast }: { toast: Toast }) {
  const { store } = useServices()
  useEffect(() => {
    const timer = setTimeout(() => store.getState().dismiss(toast.id), TOAST_MS)
    return () => clearTimeout(timer)
  }, [store, toast.id])

  return (
    <div className={`toast toast--${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
      <span>{toast.message}</span>
      <button className="icon-button" aria-label={uk.close} onClick={() => store.getState().dismiss(toast.id)}>
        ×
      </button>
    </div>
  )
}
