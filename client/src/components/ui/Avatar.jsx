import { useState } from 'react'

export default function Avatar({ src, name = 'Player', size = 'size-9', className = '' }) {
  const [failedSrc, setFailedSrc] = useState(null)
  const initials = String(name).trim().split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase() || 'P'

  return (
    <span aria-hidden="true" className={`inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#d5a24a] text-xs font-bold text-[#172b31] ${size} ${className}`}>
      {src && src !== failedSrc
        ? <img src={src} alt="" className="h-full w-full object-cover" onError={() => setFailedSrc(src)} />
        : initials}
    </span>
  )
}
