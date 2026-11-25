import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'

const navLink = ({ isActive }) => `inline-flex min-h-10 items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors hover:bg-white/5 hover:text-white ${isActive ? 'bg-teal-400/10 font-semibold text-teal-200' : 'text-slate-300'}`
const mobileLink = ({ isActive }) => `inline-flex min-h-11 items-center justify-center whitespace-nowrap px-1 text-xs ${isActive ? 'font-semibold text-teal-300' : 'text-slate-400'}`
const mobileSectionFor = (path) => {
  if (path.startsWith('/expenses')) return 'TRACKING'
  if (path.startsWith('/posts') || path.startsWith('/evaluations')) return 'COMMUNITY'
  if (path.startsWith('/wishlist')) return 'WISHLIST'
  if (path.startsWith('/budget')) return 'BUDGET'
  if (path.startsWith('/reports')) return 'REPORTS'
  if (path.startsWith('/notifications')) return 'UPDATES'
  if (path.startsWith('/history')) return 'PURCHASES'
  if (path.startsWith('/users/') || path.startsWith('/profile')) return 'PROFILE'
  if (path.startsWith('/home')) return new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date()).toUpperCase()
  return 'PLAY SMARTER'
}

export default function Navbar() {
  const { user, loading, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const isModerator = ['admin', 'moderator'].includes(user?.role)
  const mobileSection = mobileSectionFor(location.pathname)
  const handleLogout = () => { logout(); navigate('/') }

  return <>
    <header className="w-full border-b border-slate-800/70 bg-[#020617]/80">
      <nav aria-label="Main navigation" className="mx-auto flex min-h-[76px] max-w-[1440px] items-center gap-7 px-6 sm:px-10 lg:px-20">
        <Link to="/" className="shrink-0 font-display text-sm font-bold tracking-tight text-slate-50 xl:text-lg xl:text-teal-300"><span aria-hidden="true" className="mr-3 text-[26px] font-normal leading-none text-teal-300 xl:hidden">◡</span>DON&apos;T WHALE</Link>
        <div className="hidden min-w-0 flex-1 items-center gap-1 xl:flex">
          <NavLink to={user ? '/home' : '/'} end className={navLink}>Home</NavLink>
          {user && <NavLink to="/expenses" className={navLink}>Expenses</NavLink>}
          {user && <NavLink to="/posts" className={navLink}>Community</NavLink>}
          {user && <NavLink to="/wishlist" className={navLink}>Wishlist</NavLink>}
          {user && <NavLink to="/reports" className={navLink}>Reports</NavLink>}
          {user && <NavLink to="/budget" className={navLink}>Budget</NavLink>}
          {isModerator && <NavLink to="/admin" className={navLink}>Admin</NavLink>}
        </div>
        <div className="ml-auto hidden items-center gap-3 xl:flex">
          {!loading && (user ? <>
            <NavLink to="/notifications" className={navLink}>Notifications</NavLink>
            <Link to={`/users/${encodeURIComponent(user.username)}`} className="inline-flex min-h-10 items-center rounded-lg border border-slate-700/70 px-3 text-sm font-medium text-slate-200 hover:border-teal-400/40 hover:text-teal-300">{user.username}</Link>
            <button type="button" onClick={handleLogout} className="min-h-11 px-2 text-sm text-slate-400 hover:text-teal-300">Log out</button>
          </> : <>
            <Link to="/login" className="text-sm text-slate-300 hover:text-teal-300">Log in</Link>
            <Link to="/register" className="rounded-xl bg-teal-500 px-5 py-3 text-sm font-semibold text-slate-950 hover:bg-teal-400">Get started</Link>
          </>)}
        </div>
        <span className="ml-auto text-[11px] font-bold tracking-wide text-slate-500 xl:hidden">{mobileSection}</span>
      </nav>
    </header>
    <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[#1e293b] bg-[#020617] px-3 pb-[env(safe-area-inset-bottom)] xl:hidden">
      <NavLink to={user ? '/home' : '/'} end className={mobileLink}>Home</NavLink>
      <NavLink to="/expenses" className={mobileLink}>Expenses</NavLink>
      <NavLink to="/posts" className={mobileLink}>Community</NavLink>
      <NavLink to="/wishlist" className={mobileLink}>Wishlist</NavLink>
      <NavLink to={user ? `/users/${encodeURIComponent(user.username)}` : '/login'} className={mobileLink}>Profile</NavLink>
    </nav>
  </>
}
