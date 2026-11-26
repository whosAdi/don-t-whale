import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/useAuth'
import Avatar from '../ui/Avatar'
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
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const activeOther = otherSections.some(([, path]) => path === pathname)
  const section = [...mainSections, ...otherSections].find(([, path]) => path === pathname)?.[0] || 'Overview'
  const handleLogout = () => { logout(); navigate('/') }

  return <div className="taxonomy-shell admin-shell">
    <aside className="taxonomy-sidebar">
      <div className="taxonomy-brand">
        <Link to="/home">don’t whale</Link>
        <span>Spend thoughtfully. Play fully.</span>
      </div>
      <Link to={`/users/${encodeURIComponent(user?.username || '')}`} className="taxonomy-mobile-profile" aria-label="My profile"><Avatar src={user?.avatar} name={user?.username} /></Link>
      <nav aria-label="Main navigation" className="taxonomy-main-nav">
        <Link to="/home">Discover</Link>
        <Link to="/expenses">My spending</Link>
        <Link to="/wishlist">Wishlist</Link>
        <Link to="/posts">My posts</Link>
        <span className="taxonomy-nav-label">Community</span>
        <Link to="/posts">Games</Link>
        <Link to="/posts">Categories</Link>
        <Link to="/home">Following</Link>
        <span className="taxonomy-nav-label">Workspace</span>
        <Link className="is-active" to="/admin" aria-current="page">Admin console</Link>
      </nav>
      <div className="taxonomy-account">
        <Avatar src={user?.avatar} name={user?.username || 'Admin'} className="taxonomy-avatar" />
        <span><strong>{user?.username || 'Admin'}</strong><small>{user?.role || 'Admin'}</small></span>
        <button type="button" onClick={handleLogout} aria-label="Log out">Log out</button>
      </div>
    </aside>
    <main className="taxonomy-main">
      <div className="admin-topbar"><nav aria-label="Breadcrumb"><Link to="/admin/overview">Admin</Link><span aria-hidden="true">/</span><span aria-current="page">{section}</span></nav><div><span>{user?.role === 'admin' ? 'Administrator' : 'Moderator'}</span><Link to="/home">Back to app</Link></div></div>
      <div className="taxonomy-content admin-content">
        <header className="taxonomy-heading"><h1>Admin console</h1><p>Review the community and manage the catalog.</p></header>
        <nav className="taxonomy-tabs" aria-label="Admin console sections">
          {mainSections.map(([label, path]) => <NavLink key={path} to={path} className={({ isActive }) => isActive ? 'is-active' : ''}>{label}</NavLink>)}
          <details className={activeOther ? 'admin-more is-active' : 'admin-more'}>
            <summary>More</summary>
            <div className="admin-more-menu">{otherSections.map(([label, path]) => <NavLink key={path} to={path} className={({ isActive }) => isActive ? 'is-active' : ''}>{label}</NavLink>)}</div>
          </details>
        </nav>
        <Outlet />
      </div>
    </main>
  </div>
}
