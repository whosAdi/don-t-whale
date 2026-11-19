import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../api/axios'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Loader from '../../components/ui/Loader'
import { useAuth } from '../../context/useAuth'

export default function Dashboard() {
    const { user, logout } = useAuth()
    const navigate = useNavigate()
    const [stats, setStats] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const loadStats = useCallback(() => {
        api.get('/admin/stats')
            .then((res) => {
                setStats(res.data.data)
                setError('')
            })
            .catch((err) => {
                setError(err.response?.data?.message || 'Unable to load dashboard stats.')
            })
            .finally(() => setLoading(false))
    }, [])

    useEffect(() => {
        loadStats()
    }, [loadStats])

    const handleRetry = () => {
        setLoading(true)
        setError('')
        loadStats()
    }

    return (
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-300">
                        Moderation
                    </p>
                    <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">Admin Dashboard</h1>
                </div>
                <Button
                    variant="secondary"
                    onClick={() => {
                        logout()
                        navigate('/')
                    }}
                >
                    Log out ({user.role})
                </Button>
            </div>

            {loading ? (
                <Card className="mt-6 p-6">
                    <Loader label="Loading dashboard stats…" />
                </Card>
            ) : error ? (
                <Card className="mt-6 p-6">
                    <h2 className="text-lg font-semibold text-white">Dashboard unavailable</h2>
                    <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>
                    <Button variant="secondary" onClick={handleRetry} className="mt-5">
                        Try again
                    </Button>
                </Card>
            ) : !stats ? null : (
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Stat label="Total users" value={stats.totalUsers} />
                    <Stat label="Total posts" value={stats.totalPosts} />
                    <Stat label="Pending reports" value={stats.pendingReports} />
                </div>
            )}
        </div>
    )
}

function Stat({ label, value }) {
    return (
        <Card className="p-5">
            <p className="text-sm text-slate-400">{label}</p>
            <p className="mt-2 text-3xl font-bold text-white">{value ?? '—'}</p>
        </Card>
    )
}
