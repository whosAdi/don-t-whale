import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import NotificationBell from './NotificationBell'
import Avatar from '../ui/Avatar'
import { isSuspended } from '../../utils/suspension'
import { needsProfileSetup } from '../../utils/profileSetup'
import useLogout from '../../hooks/useLogout'
import InlineSpinner from '../ui/InlineSpinner'

const navLink = ({ isActive }) => `inline-flex min-h-10 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors hover:bg-white/5 hover:text-white ${isActive ? 'bg-teal-400/10 font-semibold text-teal-200' : 'text-slate-300'}`

export default function Navbar() {
  const { user, loading } = useAuth()
  const { busy: loggingOut, signOut } = useLogout()
  const location = useLocation()
  const brandPage = ['/', '/login', '/register'].includes(location.pathname)
  const isModerator = ['admin', 'moderator'].includes(user?.role)
  const restricted = isSuspended(user) || needsProfileSetup(user)
  const profile = restricted ? '/profile/edit' : `/users/${encodeURIComponent(user?.username || '')}`

  return (
    <header className={`site-nav w-full border-b border-slate-800/70 bg-[#020617]/80 ${brandPage ? 'site-nav--landing' : ''}`}>
      <nav aria-label="Main navigation" className="mx-auto flex min-h-[76px] max-w-[1440px] items-center gap-7 px-6 sm:px-10 lg:px-20">
        <Link to={restricted ? profile : '/'} className="flex shrink-0 items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-50"><img src="/whale-logo-on-dark.svg" alt="" className="h-9 w-12 object-contain" />DON&apos;T WHALE</Link>
        <div className="hidden min-w-0 flex-1 items-center gap-1 md:flex">
          <NavLink to={restricted ? profile : user ? '/home' : '/'} end className={navLink}>{restricted ? 'My profile' : 'Home'}</NavLink>
          {user && !restricted && <NavLink to="/expenses" className={navLink}>Expenses</NavLink>}
          {user && !restricted && <NavLink to="/posts" className={navLink}>Community</NavLink>}
          {user && !restricted && <NavLink to="/wishlist" className={navLink}>Wishlist</NavLink>}
          {user && !restricted && <NavLink to="/reports" className={navLink}>Reports</NavLink>}
          {user && !restricted && <NavLink to="/budget" className={navLink}>Budget</NavLink>}
          {isModerator && !restricted && <NavLink to="/admin" className={navLink}>Admin</NavLink>}
        </div>
        {!loading && user && !restricted && <NotificationBell userId={user.id} />}
        {!loading && user && <Link to={profile} aria-label="My profile" className="ml-auto md:hidden"><Avatar src={user.avatar} name={user.username} /></Link>}
        <div className="ml-auto hidden items-center gap-3 md:flex">
          {!loading && (user ? <>
            <Link to={profile} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-700/70 px-2 pr-3 text-sm font-medium text-slate-200 hover:border-teal-400/40 hover:text-teal-300"><Avatar src={user.avatar} name={user.username} size="size-7" />{user.username}</Link>
            <button type="button" onClick={signOut} disabled={loggingOut} className="inline-flex min-h-11 items-center gap-2 px-2 text-sm text-slate-400 hover:text-teal-300 disabled:cursor-wait"><span>{loggingOut ? 'Logging out…' : 'Log out'}</span>{loggingOut && <InlineSpinner />}</button>
          </> : <>
            <Link to="/login" className="text-sm text-slate-300 hover:text-teal-300">Log in</Link>
            <Link to="/register" className="rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400">Get started</Link>
          </>)}
        </div>
      </nav>
    </header>
  )
}
