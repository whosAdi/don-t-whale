import { Navigate } from 'react-router-dom'
import Loader from '../components/ui/Loader'
import { useAuth } from '../context/useAuth'
import { isSuspended } from '../utils/suspension'
import { needsProfileSetup } from '../utils/profileSetup'

export default function ProtectedRoute({ children, profileOnly = false }) {
    const { user, loading } = useAuth()
    if (loading) return <Loader label="Checking your session…" />
    if (!user) return <Navigate to="/login" replace />
    if (!profileOnly && (isSuspended(user) || needsProfileSetup(user))) return <Navigate to="/profile/edit" replace />
    return children
}
