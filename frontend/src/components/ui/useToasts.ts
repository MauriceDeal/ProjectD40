import { useCallback, useRef, useState } from 'react'

export type ToastTone = 'success' | 'info' | 'danger'
export interface ToastMessage { id: number; tone: ToastTone; text: string }

/** Korte, zelfsluitende feedbackmeldingen na toevoegen, wijzigen, importeren, exporteren of uploaden. */
export function useToasts(timeoutMs = 4500) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const nextId = useRef(1)
  const dismiss = useCallback((id: number) => setToasts((current) => current.filter((toast) => toast.id !== id)), [])
  const notify = useCallback((text: string, tone: ToastTone = 'success') => {
    const id = nextId.current++
    setToasts((current) => [...current.slice(-2), { id, tone, text }])
    window.setTimeout(() => dismiss(id), tone === 'danger' ? timeoutMs * 2 : timeoutMs)
  }, [dismiss, timeoutMs])
  return { toasts, notify, dismiss }
}
