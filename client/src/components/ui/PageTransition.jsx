import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

export default function PageTransition() {
  const { key } = useLocation()
  const previousKey = useRef(key)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (previousKey.current === key) return undefined
    previousKey.current = key
    setVisible(true)
    const timeout = window.setTimeout(() => setVisible(false), 380)
    return () => window.clearTimeout(timeout)
  }, [key])

  if (!visible) return null
  return (
    <div key={key} className="page-transition" role="status" aria-live="polite" aria-label="Loading page">
      <div className="page-transition-content">
        <span className="page-transition-mark" aria-hidden="true">DW</span>
        <span>Loading page…</span>
        <span className="page-transition-track" aria-hidden="true"><span /></span>
      </div>
    </div>
  )
}
