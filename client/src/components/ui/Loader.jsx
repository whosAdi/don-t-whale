export default function Loader({ label = 'Loading', className = '' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-center gap-3 py-8 text-sm text-slate-300 ${className}`}
    >
      <span
        aria-hidden="true"
        className="size-5 animate-spin rounded-full border-2 border-white/15 border-t-teal-300"
      />
      <span>{label}</span>
    </div>
  )
}
