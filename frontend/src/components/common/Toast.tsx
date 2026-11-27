import React, { useEffect, useRef } from 'react'
import { CheckCircle2, AlertCircle, AlertTriangle, Info, X } from 'lucide-react'

export type ToastType = 'success' | 'error' | 'warning' | 'info'

export interface ToastMessage {
  id: string
  type: ToastType
  title: string
  message?: string
  dedupeKey?: string
  durationMs?: number
}

interface ToastProps {
  toasts: ToastMessage[]
  onDismiss: (id: string) => void
}

export const ToastContainer: React.FC<ToastProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null

  return (
    <div className="digexa-toast-container" role="region" aria-live="polite">
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </div>
  )
}

const ToastItem: React.FC<{ toast: ToastMessage; onDismiss: (id: string) => void }> = ({
  toast,
  onDismiss,
}) => {
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  const duration =
    toast.durationMs ?? (toast.type === 'error' || toast.type === 'warning' ? 4200 : 2800)

  useEffect(() => {
    const timer = setTimeout(() => {
      onDismissRef.current(toast.id)
    }, duration)
    return () => clearTimeout(timer)
  }, [toast.id, duration])

  const icons = {
    success: <CheckCircle2 size={17} className="digexa-toast__icon--success" />,
    error: <AlertCircle size={17} className="digexa-toast__icon--error" />,
    warning: <AlertTriangle size={17} className="digexa-toast__icon--warning" />,
    info: <Info size={17} className="digexa-toast__icon--info" />,
  }

  return (
    <div className={`digexa-toast digexa-toast--${toast.type}`}>
      <div className="digexa-toast__icon-wrapper">{icons[toast.type]}</div>
      <div className="digexa-toast__content">
        <div className="digexa-toast__title">{toast.title}</div>
        {toast.message && <div className="digexa-toast__message">{toast.message}</div>}
      </div>
      <button
        type="button"
        className="digexa-toast__close"
        onClick={() => onDismiss(toast.id)}
        aria-label="Close notification"
      >
        <X size={14} />
      </button>
    </div>
  )
}

