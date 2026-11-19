import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import Button from '../ui/Button'

const linkClass = ({ isActive }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 ${
    isActive
      ? 'bg-white/10 text-teal-300'
      : 'text-slate-300 hover:bg-white/5 hover:text-white'
  }`

export default function Navbar() {
  const { user, loading, logout } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)
  const navigate = useNavigate()
  const isModerator = ['admin', 'moderator'].includes(user?.role)

  const closeMenu = () => setMenuOpen(false)

  useEffect(() => {
    if (!menuOpen) return undefined
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [menuOpen])

  const handleLogout = () => {
    logout()
    closeMenu()
    navigate('/')
  }

  return (
    <header className="glass-strong sticky top-0 z-40 border-b border-white/10">
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8"
      >
        <Link
          to="/"
          onClick={closeMenu}
          className="text-lg font-bold tracking-tight text-white"
        >
          Don&apos;t Whale
        </Link>

        <button
          type="button"
          className="inline-flex size-10 items-center justify-center rounded-lg border border-white/15 text-slate-200 transition-colors hover:bg-white/5 sm:hidden"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span aria-hidden="true" className="text-xl leading-none">
            {menuOpen ? '×' : '☰'}
          </span>
        </button>

        <div
          id="primary-navigation"
          className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-2 pb-2 sm:flex sm:w-auto sm:flex-row sm:items-center sm:pb-0`}
        >
          {!loading && !user && (
            <NavLink to="/" end className={linkClass} onClick={closeMenu}>
              Discover
            </NavLink>
          )}
          {user && (
            <NavLink to="/home" className={linkClass} onClick={closeMenu}>
              My space
            </NavLink>
          )}
          {user && (
            <NavLink to="/posts" className={linkClass} onClick={closeMenu}>
              Community
            </NavLink>
          )}
          {user && (
            <NavLink to="/budget" className={linkClass} onClick={closeMenu}>
              Budget
            </NavLink>
          )}
          {user && (
            <NavLink to="/expenses" className={linkClass} onClick={closeMenu}>
              Expenses
            </NavLink>
          )}
          {user && (
            <NavLink to="/wishlist" className={linkClass} onClick={closeMenu}>
              Wishlist
            </NavLink>
          )}
          {user && (
            <NavLink
              to={`/users/${encodeURIComponent(user.username)}`}
              className={linkClass}
              onClick={closeMenu}
            >
              Profile
            </NavLink>
          )}
          {isModerator && (
            <NavLink to="/admin" className={linkClass} onClick={closeMenu}>
              Admin
            </NavLink>
          )}
          {!loading && !user && (
            <>
              <NavLink to="/login" className={linkClass} onClick={closeMenu}>
                Log in
              </NavLink>
              <Button as={Link} to="/register" onClick={closeMenu} className="sm:ml-1">
                Join the community
              </Button>
            </>
          )}
          {user && (
            <div className="flex flex-col gap-2 border-t border-white/10 pt-3 sm:ml-2 sm:flex-row sm:items-center sm:border-0 sm:pt-0">
              <NavLink
                to="/profile/edit"
                className="px-3 py-2 text-sm text-slate-400 transition-colors hover:text-teal-300"
                onClick={closeMenu}
              >
                {user.username} · Settings
              </NavLink>
              <Button variant="secondary" onClick={handleLogout}>
                Log out
              </Button>
            </div>
          )}
        </div>
      </nav>
    </header>
  )
}
