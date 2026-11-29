import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import { useAuth } from '../context/useAuth'
import { isSuspended } from '../utils/suspension'
import { needsProfileSetup } from '../utils/profileSetup'

const homeFor = (user) =>
  isSuspended(user) || needsProfileSetup(user) ? '/profile/edit' : ['admin', 'moderator'].includes(user?.role) ? '/admin' : '/home'

export default function Register() {
  const { user, loading, register, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)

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

  const handleGoogle = async () => {
    setError('')
    setGoogleBusy(true)
    try {
      const newUser = await signInWithGoogle()
      navigate(homeFor(newUser))
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to continue with Google.')
    } finally {
      setGoogleBusy(false)
    }
  }

  const googleButton = (
    <Button variant="secondary" onClick={handleGoogle} disabled={busy || googleBusy} className="min-h-[52px] w-full">
      {googleBusy ? 'Connecting to Google…' : 'Continue with Google'}
    </Button>
  )

  if (!loading && user) {
    return <Navigate to={homeFor(user)} replace />
  }

  return (
    <div className="auth-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Start playing smarter.</h1>
      <p className="mt-2 text-slate-400">Create an account and make room for the games you love.</p>
      <div className="mt-10 grid items-stretch gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <Card as="section" className="auth-story hidden min-h-[490px] border-teal-400/15 bg-teal-400/[0.04] p-10 lg:flex lg:flex-col lg:justify-between">
        <div><p className="text-sm font-semibold text-teal-300">A more mindful way to play</p><h2 className="mt-5 max-w-md text-4xl font-bold leading-tight text-white">Make your next purchase a choice.</h2><p className="mt-5 max-w-md text-base leading-7 text-slate-300">Track spending, set a comfortable budget, and ask players who get it.</p></div>
        <div className="grid grid-cols-3 gap-4 border-t border-slate-700/60 pt-6 text-sm text-slate-300"><span>Know your total</span><span>Save for later</span><span>Buy with confidence</span></div>
      </Card>
      <Card as="section" className="auth-form-card w-full max-w-[520px] p-6 sm:p-8">
        <h2 className="text-xl font-bold text-white">Create your account</h2>
        <p className="mt-2 text-sm text-slate-400">It takes just a minute to get started.</p>
        {location.state?.googleSignup && (
          <>
            <p role="status" className="mt-4 rounded-xl border border-teal-400/30 bg-teal-400/10 px-3.5 py-2.5 text-sm text-[#1b292d]">
              No profile was found for that Google account. Continue with Google to sign up.
            </p>
            <div className="mt-4">{googleButton}</div>
          </>
        )}
        {error && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200 backdrop-blur-md"
          >
            {error}
          </p>
        )}
        {location.state?.googleSignup && <div className="mt-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-[#d8ded7]" /><span>or sign up with email</span><span className="h-px flex-1 bg-[#d8ded7]" /></div>}
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Input
            label="Display name"
            name="username"
            autoComplete="username"
            minLength={3}
            maxLength={30}
            value={form.username}
            placeholder="Your gamer tag"
            onChange={handleChange}
            required
          />
          <Input
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={form.email}
            placeholder="you@example.com"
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
            placeholder="At least 8 characters"
            value={form.password}
            onChange={handleChange}
            required
          />
          <Button type="submit" disabled={busy || googleBusy} className="auth-submit mt-2 min-h-[52px] w-full">
            {busy ? 'Creating account…' : 'Create account'}
          </Button>
        </form>
        {!location.state?.googleSignup && <>
          <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-[#d8ded7]" /><span>or</span><span className="h-px flex-1 bg-[#d8ded7]" /></div>
          {googleButton}
        </>}
        <p className="mt-6 text-center text-sm text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-teal-300 transition-colors hover:text-teal-200">
            Log in
          </Link>
        </p>
      </Card>
      </div>
    </div>
  )
}
