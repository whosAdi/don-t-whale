import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import { useAuth } from '../context/useAuth'
import InlineSpinner from '../components/ui/InlineSpinner'
import { useToast } from '../context/useToast'
import { accountStatusMessage } from '../utils/accountStatus'
import { isSuspended } from '../utils/suspension'

const homeFor = (user) =>
  isSuspended(user) ? '/profile/edit' : ['admin', 'moderator'].includes(user?.role) ? '/admin' : '/home'

export default function Login() {
  const { user, loading, login, signInWithGoogle } = useAuth()
  const { showToast } = useToast()
  const navigate = useNavigate()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [showGoogleSignup, setShowGoogleSignup] = useState(false)
  const [notice] = useState(() => sessionStorage.getItem('auth_notice') || '')
  const noticeShown = useRef(false)

  useEffect(() => {
    sessionStorage.removeItem('auth_notice')
    if (notice === accountStatusMessage('banned') && !noticeShown.current) {
      noticeShown.current = true
      showToast(notice, 'error', 0)
    }
  }, [notice, showToast])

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
      const message = err.response?.data?.message ||
        'Unable to connect. Please check your connection and try again.'
      setError(message)
      if (err.code === 'account/banned' && !noticeShown.current) {
        noticeShown.current = true
        showToast(message, 'error', 0)
      }
    } finally {
      setBusy(false)
    }
  }

  const handleGoogle = async (intent = 'signin') => {
    setError('')
    setGoogleBusy(true)
    try {
      const loggedInUser = await signInWithGoogle(intent)
      navigate(homeFor(loggedInUser))
    } catch (err) {
      setShowGoogleSignup(err.code === 'account/signup-required')
      const message = err.response?.data?.message || 'Unable to sign in with Google.'
      setError(message)
      if (err.code === 'account/banned' && !noticeShown.current) {
        noticeShown.current = true
        showToast(message, 'error', 0)
      }
    } finally {
      setGoogleBusy(false)
    }
  }

  if (!loading && user) {
    return <Navigate to={homeFor(user)} replace />
  }

  return (
    <div className="auth-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Welcome back.</h1>
      <p className="mt-2 text-slate-400">Pick up where you left off and play smarter.</p>
      <div className="mt-10 grid items-stretch gap-8 lg:grid-cols-[1.1fr_0.9fr]">
      <Card as="section" className="auth-story hidden min-h-[440px] border-teal-400/15 bg-teal-400/[0.04] p-10 lg:flex lg:flex-col lg:justify-between">
        <div><p className="text-sm font-semibold text-teal-300">Your space</p><h2 className="mt-5 max-w-md text-4xl font-bold leading-tight text-white">Make room for what you love.</h2><p className="mt-5 max-w-md text-base leading-7 text-slate-300">Your budget, purchases, and community are ready when you are.</p></div>
        <div className="grid grid-cols-3 gap-4 border-t border-slate-700/60 pt-6 text-sm text-slate-300"><span>Track purchases</span><span>Plan your budget</span><span>Ask players</span></div>
      </Card>
      <Card as="section" className="auth-form-card w-full max-w-[520px] p-6 sm:p-8">
        <h2 className="text-xl font-bold text-white">Log in to your account</h2>
        <p className="mt-2 text-sm text-slate-400">Your next good decision starts here.</p>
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
            placeholder="you@example.com"
            onChange={handleChange}
            required
          />
          <Input
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={form.password}
            placeholder="Your password"
            onChange={handleChange}
            required
          />
          <div className="text-right text-sm">
            <Link to="/forgot-password" className="text-teal-300 transition-colors hover:text-teal-200">Forgot password?</Link>
          </div>
          <Button type="submit" disabled={busy || googleBusy} className="auth-submit mt-2 min-h-[52px] w-full">
            {busy && <InlineSpinner />}
            {busy ? 'Logging in…' : 'Log in'}
          </Button>
        </form>
        <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-[#d8ded7]" /><span>or</span><span className="h-px flex-1 bg-[#d8ded7]" /></div>
        <Button variant="secondary" onClick={() => handleGoogle('signin')} disabled={busy || googleBusy} className="min-h-[52px] w-full">
          {googleBusy ? 'Connecting to Google…' : 'Sign in with Google'}
        </Button>
        {showGoogleSignup && <Button variant="primary" onClick={() => handleGoogle('signup')} disabled={busy || googleBusy} className="mt-3 min-h-[52px] w-full">Sign up with Google</Button>}
        <p className="mt-6 text-center text-sm text-slate-400">
          No account?{' '}
          <Link to="/register" className="text-teal-300 transition-colors hover:text-teal-200">
            Register
          </Link>
        </p>
      </Card>
      </div>
    </div>
  )
}
