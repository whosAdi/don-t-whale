import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import { useAuth } from '../context/useAuth'

const homeFor = (user) =>
  ['admin', 'moderator'].includes(user?.role) ? '/admin' : '/home'

export default function Login() {
  const { user, loading, login } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice] = useState(() => sessionStorage.getItem('auth_notice') || '')

  useEffect(() => {
    sessionStorage.removeItem('auth_notice')
  }, [])

  const handleChange = (event) =>
    setForm({ ...form, [event.target.name]: event.target.value })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const loggedInUser = await login(form.email, form.password)
      navigate(homeFor(loggedInUser))
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Unable to connect. Please check your connection and try again.'
      )
    } finally {
      setBusy(false)
    }
  }

  if (!loading && user) {
    return <Navigate to={homeFor(user)} replace />
  }

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-16">
      <Card className="w-full max-w-sm p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-white">Log in to Don&apos;t Whale</h1>
        <p className="mt-1 text-sm text-slate-400">
          Pick up right where you left off.
        </p>
        {notice && (
          <p className="mt-4 rounded-xl border border-amber-300/25 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-100 backdrop-blur-md">
            {notice}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200 backdrop-blur-md"
          >
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={handleChange}
            required
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            onChange={handleChange}
            required
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
        <p className="mt-4 text-sm text-slate-400">
          No account?{' '}
          <Link to="/register" className="text-teal-300 transition-colors hover:text-teal-200">
            Register
          </Link>
        </p>
      </Card>
    </div>
  )
}
