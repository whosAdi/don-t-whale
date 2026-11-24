import { Outlet, useLocation } from 'react-router-dom'
import Navbar from './Navbar'

export default function MainLayout() {
  const isAdmin = useLocation().pathname.startsWith('/admin')
  return (
    <div className="flex min-h-screen flex-col bg-[#020617] pb-12 text-slate-100 xl:pb-0">
      {!isAdmin && <Navbar />}
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
    </div>
  )
}
