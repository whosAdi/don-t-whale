import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import { useAuth } from '../context/useAuth'

const homeFor = (user) =>
  ['admin', 'moderator'].includes(user?.role) ? '/admin' : '/home'

export default function Register() {
  const { user, loading, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const handleChange = (event) =>
    setForm({ ...form, [event.target.name]: event.target.value })

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const newUser = await register(form.username, form.email, form.password)
      navigate(homeFor(newUser))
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
        <h1 className="text-2xl font-bold text-white">Create your account</h1>
        <p className="mt-1 text-sm text-slate-400">
          Join a community that games with intention.
        </p>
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
            label="Username"
            name="username"
            autoComplete="username"
            minLength={3}
            maxLength={30}
            value={form.username}
            onChange={handleChange}
            required
          />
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
            autoComplete="new-password"
            minLength={8}
            hint="At least 8 characters"
            value={form.password}
            onChange={handleChange}
            required
          />
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? 'Creating account…' : 'Register'}
          </Button>
        </form>
        <p className="mt-4 text-sm text-slate-400">
          Have an account?{' '}
          <Link to="/login" className="text-teal-300 transition-colors hover:text-teal-200">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  )
}
