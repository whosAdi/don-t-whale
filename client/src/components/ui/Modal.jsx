import { useEffect, useId, useRef } from 'react'
import Button from './Button'

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export default function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  size = 'max-w-lg',
  className = '',
}) {
  const titleId = useId()
  const sectionRef = useRef(null)
  const onCloseRef = useRef(onClose)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!open) return undefined

    const previousOverflow = document.body.style.overflow
    const previouslyFocused = document.activeElement
    document.body.style.overflow = 'hidden'

    const section = sectionRef.current
    const focusables = section
      ? [...section.querySelectorAll(FOCUSABLE_SELECTOR)]
      : []
    const preferred = section?.querySelector(
      'input:not([disabled]), textarea:not([disabled]), select:not([disabled])'
    )
    ;(preferred || focusables[0] || section)?.focus()

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onCloseRef.current()
        return
      }
      if (event.key !== 'Tab' || focusables.length === 0) return

      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      if (previouslyFocused instanceof HTMLElement) previouslyFocused.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="glass-in fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-abyss-950/70 p-4 backdrop-blur-md"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        ref={sectionRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`glass-strong glass-edge glass-in w-full ${size} ${className} overflow-hidden rounded-2xl focus:outline-none`}
      >
        <header className="flex items-center justify-between gap-4 border-b border-white/10 px-5 py-4">
          <h2 id={titleId} className="text-lg font-semibold text-white">
            {title}
          </h2>
          <Button
            variant="ghost"
            aria-label="Close dialog"
            onClick={onClose}
            className="size-9 min-h-9 px-0 py-0 text-lg"
          >
            <span aria-hidden="true">×</span>
          </Button>
        </header>
        <div className="p-5">{children}</div>
        {footer && (
          <footer className="flex flex-col-reverse justify-end gap-2 border-t border-white/10 px-5 py-4 sm:flex-row">
            {footer}
          </footer>
        )}
      </section>
    </div>
  )
}
