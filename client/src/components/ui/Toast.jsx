import Button from './Button'

const styles = {
  success: 'border-teal-300/25 bg-teal-400/10 text-teal-100',
  error: 'border-rose-400/30 bg-rose-500/10 text-rose-100',
  info: 'border-cyan-300/25 bg-cyan-400/10 text-cyan-100',
}

export default function Toast({ toast, onDismiss }) {
  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`toast-in flex min-w-72 items-start justify-between gap-3 rounded-xl border p-4 shadow-2xl shadow-black/30 backdrop-blur-xl ${styles[toast.type] || styles.info}`}
    >
      <p className="text-sm leading-5">{toast.message}</p>
      <Button
        variant="ghost"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="size-7 min-h-7 shrink-0 px-0 py-0"
      >
        <span aria-hidden="true">×</span>
      </Button>
    </div>
  )
}
