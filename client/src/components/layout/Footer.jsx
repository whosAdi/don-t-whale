import { Link } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'

export default function Footer() {
  const { user, loading } = useAuth()

  return (
    <footer className="border-t border-white/10">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-sm text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>Spend mindfully. Play happily.</p>
        <div className="flex items-center gap-4">
          <Link to="/" className="transition-colors hover:text-teal-300">
            Discover
          </Link>
          {!loading &&
            (user ? (
              <Link to="/home" className="transition-colors hover:text-teal-300">
                My space
              </Link>
            ) : (
              <Link to="/login" className="transition-colors hover:text-teal-300">
                Log in
              </Link>
            ))}
          <span>&copy; {new Date().getFullYear()} Don&apos;t Whale</span>
        </div>
      </div>
    </footer>
  )
}
