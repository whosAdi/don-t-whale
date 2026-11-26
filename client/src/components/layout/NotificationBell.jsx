import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/axios'

export default function NotificationBell({ userId }) {
  const [open, setOpen] = useState(false)
  const [data, setData] = useState({ notices: [], unreadCount: 0 })
  const container = useRef(null)

  useEffect(() => {
    if (!userId) return undefined
    let active = true
    const refresh = () => api.get('/notifications/summary')
      .then((response) => { if (active) setData(response.data.data) })
      .catch(() => {})
    refresh()
    const timer = window.setInterval(refresh, 30000)
    window.addEventListener('focus', refresh)
    window.addEventListener('dont-whale:notice', refresh)
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('dont-whale:notice', refresh) }
  }, [userId])

  useEffect(() => {
    if (!open) return undefined
    const closeOutside = (event) => { if (!container.current?.contains(event.target)) setOpen(false) }
    const closeEscape = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('keydown', closeEscape)
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeEscape) }
  }, [open])

  const markRead = async (notice) => {
    setOpen(false)
    if (notice.is_read) return
    try {
      await api.patch(`/notifications/${encodeURIComponent(notice.id)}/read`)
      setData((current) => ({ ...current, unreadCount: Math.max(0, current.unreadCount - 1), notices: current.notices.map((item) => item.id === notice.id ? { ...item, is_read: 1 } : item) }))
    } catch { /* Keep the notice unread if the update fails. */ }
  }

  return <div ref={container} className="relative ml-auto md:ml-0">
    <button type="button" aria-label={`Notifications, ${data.unreadCount} unread`} aria-expanded={open} aria-controls="notification-menu" onClick={() => setOpen((value) => !value)} className="relative grid size-11 place-items-center rounded-xl border border-slate-700/70 text-slate-200 hover:border-teal-400/50 hover:text-teal-300 focus:outline-none focus:ring-2 focus:ring-teal-400">
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-5"><path strokeLinecap="round" strokeLinejoin="round" d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" /></svg>
      {data.unreadCount > 0 && <span className="absolute -right-2 -top-2 grid min-h-5 min-w-5 place-items-center rounded-full bg-teal-400 px-1 text-[11px] font-bold text-slate-950">{data.unreadCount > 9 ? '9+' : data.unreadCount}</span>}
    </button>
    {open && <div id="notification-menu" className="absolute right-0 z-40 mt-3 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-slate-700 bg-slate-950 p-3 shadow-2xl">
      <div className="flex items-center justify-between px-2 py-1"><h2 className="font-semibold text-white">Notifications</h2><span className="text-xs text-slate-400">{data.unreadCount} unread</span></div>
      <div className="mt-2 max-h-80 divide-y divide-slate-800 overflow-y-auto">{data.notices.slice(0, 5).length ? data.notices.slice(0, 5).map((notice) => <Link key={notice.id} to={notice.link || '/notifications'} onClick={() => markRead(notice)} className={`block rounded-lg px-3 py-3 text-sm hover:bg-white/5 ${notice.is_read ? 'text-slate-400' : 'text-slate-100'}`}>{notice.message}</Link>) : <p className="px-3 py-5 text-sm text-slate-400">No notifications yet.</p>}</div>
      <Link to="/notifications" onClick={() => setOpen(false)} className="mt-2 block rounded-lg px-3 py-2 text-center text-sm font-semibold text-teal-300 hover:bg-white/5">View all updates</Link>
    </div>}
  </div>
}
