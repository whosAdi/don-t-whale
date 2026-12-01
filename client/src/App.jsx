import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import MainLayout from './components/layout/MainLayout'
import AdminRoute from './routes/AdminRoute'
import ProtectedRoute from './routes/ProtectedRoute'
import Landing from './pages/Landing'
import Login from './pages/Login'
import ForgotPassword from './pages/ForgotPassword'
import Register from './pages/Register'
import Home from './pages/Home'
import EditProfile from './pages/EditProfile'
import PublicProfile from './pages/PublicProfile'
import Budget from './pages/Budget'
import Expenses from './pages/Expenses'
import Wishlist from './pages/Wishlist'
import Posts from './pages/Posts'
import Dashboard from './pages/admin/Dashboard'
import AdminLayout from './components/layout/AdminLayout'
import Taxonomy from './pages/admin/Taxonomy'
import { UsersPage, ModerationPage, ReportsPage, EvaluationsPage, CatalogPage, SignalsPage, AnalyticsPage, AuditPage } from './pages/admin/Pages'
import SpendingInsights from './pages/SpendingInsights'
import PurchaseHistory from './pages/PurchaseHistory'
import Notifications from './pages/Notifications'
import PostDetail from './pages/PostDetail'
import NewPost from './pages/NewPost'
import EditPost from './pages/EditPost'
import Forbidden from './pages/Forbidden'
import NotFound from './pages/NotFound'
import Members from './pages/Members'
import Messages from './pages/Messages'
import { useAuth } from './context/useAuth'
import { isSuspended } from './utils/suspension'
import PageTransition from './components/ui/PageTransition'

export default function App() {
  const { user } = useAuth()
  const location = useLocation()
  if (isSuspended(user) && location.pathname !== '/profile/edit') {
    return <Navigate to="/profile/edit" replace />
  }
  return (
    <>
    <PageTransition />
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/register" element={<Register />} />
        <Route path="/users/:username" element={isSuspended(user) ? <Navigate to="/profile/edit" replace /> : <PublicProfile />} />
        <Route path="/403" element={<Forbidden />} />
        <Route
          path="/home"
          element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          }
        />
        <Route
          path="/profile/edit"
          element={
            <ProtectedRoute profileOnly>
              <EditProfile />
            </ProtectedRoute>
          }
        />
        <Route
          path="/budget"
          element={
            <ProtectedRoute>
              <Budget />
            </ProtectedRoute>
          }
        />
        <Route
          path="/expenses"
          element={
            <ProtectedRoute>
              <Expenses />
            </ProtectedRoute>
          }
        />
        <Route
          path="/wishlist"
          element={
            <ProtectedRoute>
              <Wishlist />
            </ProtectedRoute>
          }
        />
        <Route
          path="/posts"
          element={
            <ProtectedRoute>
              <Posts />
            </ProtectedRoute>
          }
        />
        <Route path="/posts/new" element={<ProtectedRoute><NewPost /></ProtectedRoute>} />
        <Route path="/evaluations/new" element={<ProtectedRoute><NewPost evaluation /></ProtectedRoute>} />
        <Route path="/posts/:id" element={<ProtectedRoute><PostDetail /></ProtectedRoute>} />
        <Route path="/posts/:id/edit" element={<ProtectedRoute><EditPost /></ProtectedRoute>} />
        <Route path="/members" element={<ProtectedRoute><Members /></ProtectedRoute>} />
        <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
        <Route path="/history" element={<ProtectedRoute><PurchaseHistory /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><SpendingInsights /></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
          <Route index element={<Navigate to="moderation" replace />} />
          <Route path="overview" element={<Dashboard />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="moderation" element={<ModerationPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="evaluations" element={<EvaluationsPage />} />
          <Route path="catalog" element={<CatalogPage />} />
          <Route path="categories" element={<Taxonomy />} />
          <Route path="signals" element={<SignalsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="audit" element={<AuditPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  )
}
