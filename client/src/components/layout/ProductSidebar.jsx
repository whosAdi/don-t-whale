import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import Avatar from '../ui/Avatar'
import { isSuspended } from '../../utils/suspension'
import useLogout from '../../hooks/useLogout'
import InlineSpinner from '../ui/InlineSpinner'

export default function ProductSidebar() {
  const { user } = useAuth()
  const { busy: loggingOut, signOut } = useLogout()
  const active = ({ isActive }) => isActive ? 'is-active' : ''
  const profile = user ? `/users/${encodeURIComponent(user.username)}` : '/login'
  const restricted = isSuspended(user)
  const profileLink = restricted ? '/profile/edit' : profile
  return <aside className="taxonomy-sidebar product-sidebar">
      <div className="taxonomy-brand"><Link to={restricted ? profileLink : '/posts'}><img src="/whale-logo-on-dark.svg" alt="" className="taxonomy-brand-mark" />don’t whale</Link><span>Spend thoughtfully. Play fully.</span></div>
      <Link to={profileLink} className="taxonomy-mobile-profile" aria-label="My profile"><Avatar src={user?.avatar} name={user?.username} /></Link>
      <nav aria-label="Main navigation" className="taxonomy-main-nav">
        {restricted ? <NavLink to="/profile/edit" className={active}>My profile</NavLink> : <>
        <NavLink to="/posts" className={active}>Discover</NavLink>
        <NavLink to="/members" className={active}>Members</NavLink>
        <NavLink to="/messages" className={active}>Messages</NavLink>
        <NavLink to="/expenses" className={active}>My spending</NavLink>
        <NavLink to="/wishlist" className={active}>Wishlist</NavLink>
        <NavLink to="/home" className={active}>My space</NavLink>
        {['admin', 'moderator'].includes(user?.role) && <><span className="taxonomy-nav-label">Workspace</span><NavLink to="/admin" className={active}>Admin console</NavLink></>}
        </>}
      </nav>
      <div className="taxonomy-account">
        <Avatar src={user?.avatar} name={user?.username} className="taxonomy-avatar" />
        <Link to={profileLink}><strong>{user?.username || 'Player'}</strong><small>Player account</small></Link>
        <button type="button" onClick={signOut} disabled={loggingOut} aria-label="Log out" className="inline-flex items-center gap-2 disabled:cursor-wait">{loggingOut ? 'Logging out…' : 'Log out'}{loggingOut && <InlineSpinner />}</button>
      </div>
    </aside>
}
