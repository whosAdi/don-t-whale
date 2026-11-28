import { Navigate } from 'react-router-dom'
import Loader from '../components/ui/Loader'
import { useAuth } from '../context/useAuth'
import { isSuspended } from '../utils/suspension'

export default function AdminRoute({ children }) {
    const { user, loading } = useAuth()
    if (loading) return <Loader label="Checking your session…" />
    if (!user) return <Navigate to="/login" replace />
    if (isSuspended(user)) return <Navigate to="/profile/edit" replace />
    if (!['admin', 'moderator'].includes(user.role)) return <Navigate to="/403" replace />
    return children
}
