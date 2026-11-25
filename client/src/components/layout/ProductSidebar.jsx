import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'

export default function ProductSidebar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const active = ({ isActive }) => isActive ? 'is-active' : ''
  const profile = user ? `/users/${encodeURIComponent(user.username)}` : '/login'
  const signOut = () => { logout(); navigate('/') }
  return <aside className="taxonomy-sidebar product-sidebar">
      <div className="taxonomy-brand"><Link to="/posts">don’t whale</Link><span>Spend thoughtfully. Play fully.</span></div>
      <nav aria-label="Main navigation" className="taxonomy-main-nav">
        <NavLink to="/posts" className={active}>Discover</NavLink>
        <NavLink to="/expenses" className={active}>My spending</NavLink>
        <NavLink to="/wishlist" className={active}>Wishlist</NavLink>
        <NavLink to="/home" className={active}>My space</NavLink>
        <span className="taxonomy-nav-label">Community</span>
        <Link to="/posts">Games</Link>
        <Link to="/posts">Categories</Link>
        <Link to="/posts">Following</Link>
        {['admin', 'moderator'].includes(user?.role) && <><span className="taxonomy-nav-label">Workspace</span><NavLink to="/admin" className={active}>Admin console</NavLink></>}
      </nav>
      <div className="taxonomy-account">
        <span className="taxonomy-avatar" aria-hidden="true">{(user?.username || 'P').slice(0, 2).toUpperCase()}</span>
        <Link to={profile}><strong>{user?.username || 'Player'}</strong><small>Player account</small></Link>
        <button type="button" onClick={signOut} aria-label="Log out">Log out</button>
      </div>
    </aside>
}
