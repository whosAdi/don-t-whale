import { useEffect, useState } from 'react'
import api from '../api/axios'
import AuthContext from './authContext'

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('token')))

    // On page load, restore the session if a token exists
    useEffect(() => {
        const token = localStorage.getItem('token')
        if (!token) return
        api
            .get('/auth/me')
            .then((res) => setUser(res.data.data.user))
            .catch(() => localStorage.removeItem('token'))
            .finally(() => setLoading(false))
    }, [])

    const login = async (email, password) => {
        const res = await api.post('/auth/login', { email, password })
        localStorage.setItem('token', res.data.data.token)
        setUser(res.data.data.user)
        return res.data.data.user
    }

    const register = async (username, email, password) => {
        const res = await api.post('/auth/register', { username, email, password })
        localStorage.setItem('token', res.data.data.token)
        setUser(res.data.data.user)
        return res.data.data.user
    }

    const logout = () => {
        localStorage.removeItem('token')
        setUser(null)
    }

    const updateUser = (updatedUser) => {
        setUser((currentUser) => currentUser ? { ...currentUser, ...updatedUser } : currentUser)
    }

    return (
        <AuthContext.Provider value={{ user, loading, login, register, logout, updateUser }}>
            {children}
        </AuthContext.Provider>
    )
}