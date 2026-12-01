import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'
import ProductSidebar from './ProductSidebar'
import './taxonomy.css'

export default function MainLayout() {
  const pathname = useLocation().pathname
  const isAdmin = pathname.startsWith('/admin')
  const isProduct = ['/home', '/posts', '/expenses', '/wishlist', '/budget', '/reports', '/history', '/notifications', '/profile', '/users', '/evaluations', '/members', '/messages'].some((route) => pathname === route || pathname.startsWith(`${route}/`))
  const isAuth = pathname === '/login' || pathname === '/register' || pathname === '/forgot-password'
  if (isProduct) return <div className="taxonomy-shell product-shell"><ProductSidebar /><main className="taxonomy-main product-main"><Outlet /></main></div>
  return (
    <div className={`app-frame flex min-h-screen flex-col text-slate-100 ${isAuth ? 'auth-shell' : ''} ${pathname === '/' ? 'landing-shell' : ''}`}>
      {!isAdmin && <Navbar />}
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  )
}
