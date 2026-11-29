const styles = {
  success: 'border-[#b8d9d2] bg-[#e2efec] text-[#1b292d]',
  error: 'border-[#e9b9b1] bg-[#fff1ef] text-[#8f3025]',
  info: 'border-[#b8d6e0] bg-[#e9f4f7] text-[#1b292d]',
}

export default function Toast({ toast, onDismiss }) {
  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className={`toast-in flex min-w-72 items-start justify-between gap-3 rounded-xl border p-4 shadow-xl shadow-black/15 ${styles[toast.type] || styles.info}`}
    >
      <p className="text-sm leading-5">{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="grid size-7 shrink-0 place-items-center rounded-md text-[#455752] hover:bg-black/5 hover:text-[#1b292d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  )
}
