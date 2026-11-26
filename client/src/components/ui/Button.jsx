const variants = {
  primary:
    'bg-[#14b8a6] text-slate-950 hover:bg-[#2dd4bf] active:bg-[#0d9488] focus-visible:outline-teal-300',
  secondary:
    'border border-[#1e293b] bg-[#0f172a] text-slate-100 hover:border-slate-600 hover:bg-[#1e293b] focus-visible:outline-teal-300',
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
      data-ui-button={variant in variants ? variant : 'primary'}
      type={isNativeButton ? type : undefined}
      disabled={isNativeButton ? disabled : undefined}
      aria-disabled={isDisabledLink ? true : undefined}
      tabIndex={isDisabledLink ? -1 : undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${isDisabledLink ? 'pointer-events-none opacity-50' : ''} ${variants[variant] || variants.primary} ${className}`}
      {...props}
    >
      {children}
    </Component>
  )
}
