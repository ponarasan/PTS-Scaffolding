import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { Icon } from '../components/Icons'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (message, type = 'success') => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`
      setToasts((current) => [
        ...current,
        { id, message, type, timestamp: Date.now() },
      ])
      setTimeout(() => dismiss(id), 4000)
    },
    [dismiss],
  )

  const success = useCallback((message) => notify(message, 'success'), [notify])
  const error = useCallback((message) => notify(message, 'error'), [notify])
  const info = useCallback((message) => notify(message, 'info'), [notify])

  const value = useMemo(
    () => ({ notify, success, error, info, dismiss, toasts }),
    [notify, success, error, info, dismiss, toasts],
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm">
        {toasts.map((toast) => (
          <Toast key={toast.id} {...toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

function Toast({ id, message, type, onDismiss }) {
  const icons = {
    success: { icon: 'check-circle', bg: 'bg-green-50', border: 'border-green-200', color: 'text-green-700' },
    error: { icon: 'alert', bg: 'bg-red-50', border: 'border-red-200', color: 'text-red-700' },
    info: { icon: 'info', bg: 'bg-blue-50', border: 'border-blue-200', color: 'text-blue-700' },
  }

  const style = icons[type] || icons.success

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-card border shadow-lg p-3 animate-slide-up',
        style.bg,
        style.border,
        style.color,
      )}
      role="alert"
    >
      <Icon name={style.icon} size={18} className="shrink-0 mt-0.5" />
      <p className="flex-1 text-sm leading-relaxed">{message}</p>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        className="shrink-0 rounded-md p-1 text-current opacity-50 hover:opacity-100"
        aria-label="Dismiss"
      >
        <Icon name="close" size={14} />
      </button>
    </div>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider')
  }
  return context
}

function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}