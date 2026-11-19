import Button from './Button'

export default function EmptyState({
  title = 'Nothing here yet',
  description,
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <div
      className={`glass-soft rounded-2xl px-6 py-10 text-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="mx-auto grid size-12 place-items-center rounded-2xl border border-white/10 bg-white/5 text-teal-300"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-6"
        >
          <rect x="2" y="7" width="20" height="11" rx="5" />
          <path d="M7.5 11v3.5M5.8 12.8h3.4" />
          <circle cx="15.8" cy="11.6" r="0.4" fill="currentColor" stroke="none" />
          <circle cx="18" cy="13.6" r="0.4" fill="currentColor" stroke="none" />
        </svg>
      </div>
      <h2 className="mt-4 text-lg font-semibold text-white">{title}</h2>
      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <Button onClick={onAction} className="mt-5">
          {actionLabel}
        </Button>
      )}
    </div>
  )
}
