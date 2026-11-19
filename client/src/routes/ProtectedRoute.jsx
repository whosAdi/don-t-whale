import { Navigate } from 'react-router-dom'
import Loader from '../components/ui/Loader'
import { useAuth } from '../context/useAuth'

export default function ProtectedRoute({ children }) {
    const { user, loading } = useAuth()
    if (loading) return <Loader label="Checking your session…" />
    return user ? children : <Navigate to="/login" replace />
}
