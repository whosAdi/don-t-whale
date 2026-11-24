import { useId } from 'react'

export default function Input({
  id,
  label,
  hint,
  error,
  className = '',
  ...props
}) {
  const generatedId = useId()
  const inputId = id || generatedId
  const hintId = hint ? `${inputId}-hint` : undefined
  const errorId = error ? `${inputId}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-slate-200">
          {label}
        </label>
      )}
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-12 w-full rounded-xl border bg-[#0f172a] px-4 py-2 text-sm text-slate-100 transition-colors duration-150 placeholder:text-slate-500 hover:border-slate-600 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/20 ${error ? 'border-rose-400/50' : 'border-[#1e293b]'} ${className}`}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="text-xs text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  )
}
