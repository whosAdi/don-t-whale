import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import NotificationBell from './NotificationBell'
import Avatar from '../ui/Avatar'

const navLink = ({ isActive }) => `inline-flex min-h-10 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors hover:bg-white/5 hover:text-white ${isActive ? 'bg-teal-400/10 font-semibold text-teal-200' : 'text-slate-300'}`

export default function Navbar() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const brandPage = ['/', '/login', '/register'].includes(location.pathname)
  const isModerator = ['admin', 'moderator'].includes(user?.role)
  const handleLogout = () => { logout(); navigate('/') }

  return (
    <header className={`site-nav w-full border-b border-slate-800/70 bg-[#020617]/80 ${brandPage ? 'site-nav--landing' : ''}`}>
      <nav aria-label="Main navigation" className="mx-auto flex min-h-[76px] max-w-[1440px] items-center gap-7 px-6 sm:px-10 lg:px-20">
        <Link to="/" className="shrink-0 font-display text-lg font-bold tracking-tight text-slate-50">DON&apos;T WHALE</Link>
        <div className="hidden min-w-0 flex-1 items-center gap-1 md:flex">
          <NavLink to={user ? '/home' : '/'} end className={navLink}>Home</NavLink>
          {user && <NavLink to="/expenses" className={navLink}>Expenses</NavLink>}
          {user && <NavLink to="/posts" className={navLink}>Community</NavLink>}
          {user && <NavLink to="/wishlist" className={navLink}>Wishlist</NavLink>}
          {user && <NavLink to="/reports" className={navLink}>Reports</NavLink>}
          {user && <NavLink to="/budget" className={navLink}>Budget</NavLink>}
          {isModerator && <NavLink to="/admin" className={navLink}>Admin</NavLink>}
        </div>
        {!loading && user && <NotificationBell userId={user.id} />}
        {!loading && user && <Link to={`/users/${encodeURIComponent(user.username)}`} aria-label="My profile" className="ml-auto md:hidden"><Avatar src={user.avatar} name={user.username} /></Link>}
        <div className="ml-auto hidden items-center gap-3 md:flex">
          {!loading && (user ? <>
            <Link to={`/users/${encodeURIComponent(user.username)}`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-700/70 px-2 pr-3 text-sm font-medium text-slate-200 hover:border-teal-400/40 hover:text-teal-300"><Avatar src={user.avatar} name={user.username} size="size-7" />{user.username}</Link>
            <button type="button" onClick={handleLogout} className="min-h-11 px-2 text-sm text-slate-400 hover:text-teal-300">Log out</button>
          </> : <>
            <Link to="/login" className="text-sm text-slate-300 hover:text-teal-300">Log in</Link>
            <Link to="/register" className="rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400">Get started</Link>
          </>)}
        </div>
      </nav>
    </header>
  )
}
