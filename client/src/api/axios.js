import axios from 'axios'

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api',
})

// Attach the token to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token')
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

// If the token is invalid or expired, log out and explain why on /login
api.interceptors.response.use(
    (res) => res,
    (err) => {
        const url = err.config?.url || ''
        const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register')
        const onLoginPage = window.location.pathname === '/login'

        if (err.response?.status === 401 && !isAuthCall && !onLoginPage) {
            sessionStorage.setItem(
                'auth_notice',
                'Your session has expired. Please log in again.'
            )
            localStorage.removeItem('token')
            window.location.href = '/login'
        } else if (err.response?.status === 403 && url.includes('/auth/me')) {
            // Suspended/banned account detected while restoring the session
            sessionStorage.setItem(
                'auth_notice',
                err.response?.data?.message || 'Your account is unavailable.'
            )
            localStorage.removeItem('token')
            window.location.href = '/login'
        }
        return Promise.reject(err)
    }
)

export default api