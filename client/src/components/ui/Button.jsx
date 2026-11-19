const variants = {
  primary:
    'bg-teal-400 text-slate-950 hover:bg-teal-300 hover:shadow-glow-teal active:bg-teal-500 focus-visible:outline-teal-300',
  secondary:
    'glass text-slate-100 hover:bg-white/10 hover:border-white/20 focus-visible:outline-teal-300',
  ghost:
    'text-slate-300 hover:bg-white/5 hover:text-white focus-visible:outline-teal-300',
  danger:
    'border border-rose-400/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 focus-visible:outline-rose-400',
}

export default function Button({
  as: Component = 'button',
  variant = 'primary',
  type = 'button',
  disabled = false,
  className = '',
  children,
  ...props
}) {
  const isNativeButton = Component === 'button'
  const isDisabledLink = !isNativeButton && disabled

  return (
    <Component
      type={isNativeButton ? type : undefined}
      disabled={isNativeButton ? disabled : undefined}
      aria-disabled={isDisabledLink ? true : undefined}
      tabIndex={isDisabledLink ? -1 : undefined}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 ${isDisabledLink ? 'pointer-events-none opacity-50' : ''} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}
