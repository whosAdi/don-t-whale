import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'

const adminSections = [
  ['Dashboard', '/admin'],
  ['Users', '/admin/users'],
  ['Moderation', '/admin/moderation'],
  ['Reports', '/admin/reports'],
  ['Evaluations', '/admin/evaluations'],
  ['Catalog', '/admin/catalog'],
  ['Wishlists & Purchases', '/admin/signals'],
  ['Analytics', '/admin/analytics'],
  ['Audit Logs', '/admin/audit'],
]

const linkClass = ({ isActive }) => `block rounded-lg px-2 py-1.5 text-[13px] transition-colors hover:bg-[#1e293b] hover:text-teal-300 ${isActive ? 'font-semibold text-teal-300' : 'text-slate-400'}`

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const current = adminSections.find(([, path]) => path === pathname)?.[0] || 'Dashboard'
  const handleLogout = () => { logout(); navigate('/') }

  return <div className="mx-auto grid w-full max-w-[1440px] gap-8 px-6 pb-20 pt-8 sm:px-10 lg:grid-cols-[224px_1fr] lg:pb-12">
    <aside className="hidden self-start rounded-2xl border border-[#1e293b] bg-[#0f172a] p-5 lg:block">
      <Link to="/admin" className="font-display text-lg font-bold text-teal-300">DON&apos;T WHALE</Link>
      <p className="mt-3 text-[11px] font-bold text-slate-400">ADMIN CONSOLE</p>
      <nav aria-label="Admin sections" className="mt-3 flex flex-col gap-1">
        {adminSections.map(([label, path]) => <NavLink key={path} to={path} end={path === '/admin'} className={linkClass}>{label}</NavLink>)}
      </nav>
      <p className="mt-4 text-xs text-slate-400">{user?.username} • {user?.role}</p>
      <Link to="/home" className="mt-4 block text-xs text-teal-300 hover:text-teal-200">Back to my space</Link>
    </aside>

    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-6 text-xs text-slate-400">
        <Link to="/admin" className="font-display font-bold text-teal-300 lg:hidden">DON&apos;T WHALE</Link>
        <span className="font-semibold text-teal-300">ADMIN / {current.toUpperCase()}</span>
        <Link to="/notifications" className="hidden hover:text-teal-300 sm:inline">Notifications</Link>
        <span className="hidden font-semibold uppercase text-amber-400 sm:inline">{user?.role}</span>
        <button type="button" onClick={handleLogout} className="ml-auto min-h-10 text-slate-400 hover:text-teal-300">Log out</button>
      </div>
      <Outlet />
    </div>

    {menuOpen && <div className="fixed inset-0 z-50 bg-slate-950/80 lg:hidden" onClick={() => setMenuOpen(false)}>
      <nav aria-label="More admin sections" className="absolute inset-x-4 bottom-16 rounded-2xl border border-[#1e293b] bg-[#0f172a] p-4" onClick={(event) => event.stopPropagation()}>
        {adminSections.map(([label, path]) => <NavLink key={path} to={path} end={path === '/admin'} onClick={() => setMenuOpen(false)} className={linkClass}>{label}</NavLink>)}
      </nav>
    </div>}
    <nav aria-label="Admin mobile navigation" className="fixed inset-x-0 bottom-0 z-50 flex justify-around border-t border-[#1e293b] bg-[#020617] px-4 pb-[env(safe-area-inset-bottom)] text-xs lg:hidden">
      <NavLink to="/admin" end className={(state) => `${linkClass(state)} flex min-h-12 items-center`}>Dashboard</NavLink>
      <NavLink to="/admin/reports" className={(state) => `${linkClass(state)} flex min-h-12 items-center`}>Reports</NavLink>
      <NavLink to="/admin/users" className={(state) => `${linkClass(state)} flex min-h-12 items-center`}>Users</NavLink>
      <button type="button" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="min-h-12 px-2 text-slate-400">More</button>
    </nav>
  </div>
}
