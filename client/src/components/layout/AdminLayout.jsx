import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import Avatar from '../ui/Avatar'
import useLogout from '../../hooks/useLogout'
import InlineSpinner from '../ui/InlineSpinner'
import './taxonomy.css'

const mainSections = [
  ['Moderation', '/admin/moderation'],
  ['Users', '/admin/users'],
  ['Catalog', '/admin/catalog'],
  ['Categories', '/admin/categories'],
]

const otherSections = [
  ['Overview', '/admin/overview'],
  ['Reports', '/admin/reports'],
  ['Evaluations', '/admin/evaluations'],
  ['Wishlists & purchases', '/admin/signals'],
  ['Analytics', '/admin/analytics'],
  ['Audit logs', '/admin/audit'],
]

export default function AdminLayout() {
  const { user } = useAuth()
  const { busy: loggingOut, signOut } = useLogout()
  const { pathname } = useLocation()
  const section = [...mainSections, ...otherSections].find(([, path]) => path === pathname)?.[0] || 'Overview'

  return <div className="taxonomy-shell admin-shell">
    <aside className="taxonomy-sidebar">
      <div className="taxonomy-brand">
        <Link to="/home"><img src="/whale-logo-on-dark.svg" alt="" className="taxonomy-brand-mark" />don’t whale</Link>
        <span>Spend thoughtfully. Play fully.</span>
      </div>
      <Link to={`/users/${encodeURIComponent(user?.username || '')}`} className="taxonomy-mobile-profile" aria-label="My profile"><Avatar src={user?.avatar} name={user?.username} /></Link>
      <nav aria-label="Main navigation" className="taxonomy-main-nav">
        <Link to="/home">Discover</Link>
        <Link to="/expenses">My spending</Link>
        <Link to="/wishlist">Wishlist</Link>
        <Link to="/posts">My posts</Link>
        <span className="taxonomy-nav-label">Workspace</span>
        <Link className="is-active" to="/admin" aria-current="page">Admin console</Link>
      </nav>
      <div className="taxonomy-account">
        <Avatar src={user?.avatar} name={user?.username || 'Admin'} className="taxonomy-avatar" />
        <span><strong>{user?.username || 'Admin'}</strong><small>{user?.role || 'Admin'}</small></span>
        <button type="button" onClick={signOut} disabled={loggingOut} aria-label="Log out" className="inline-flex items-center gap-2 disabled:cursor-wait">{loggingOut ? 'Logging out…' : 'Log out'}{loggingOut && <InlineSpinner />}</button>
      </div>
    </aside>
    <main className="taxonomy-main">
      <div className="admin-topbar"><nav aria-label="Breadcrumb"><Link to="/admin/overview">Admin</Link><span aria-hidden="true">/</span><span aria-current="page">{section}</span></nav><div><span>{user?.role === 'admin' ? 'Administrator' : 'Moderator'}</span><Link to="/home">Back to app</Link></div></div>
      <div className="taxonomy-content admin-content">
        <header className="taxonomy-heading"><h1>Admin console</h1><p>Review the community and manage the catalog.</p></header>
        <nav className="taxonomy-tabs" aria-label="Admin console sections">
          {[...mainSections, ...otherSections].map(([label, path]) => <NavLink key={path} to={path} className={({ isActive }) => isActive ? 'is-active' : ''}>{label}</NavLink>)}
        </nav>
        <Outlet />
      </div>
    </main>
  </div>
}
