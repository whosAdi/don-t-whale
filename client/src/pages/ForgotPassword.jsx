import { useState } from 'react'
import { sendPasswordResetEmail } from 'firebase/auth'
import { Link } from 'react-router-dom'
import { firebaseAuth } from '../api/firebase'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'

export default function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      if (!firebaseAuth) throw new Error('Password reset is unavailable right now. Please try again later.')
      await sendPasswordResetEmail(firebaseAuth, email.trim())
      setSent(true)
    } catch (err) {
      if (err.code === 'auth/user-not-found') {
        setSent(true)
        return
      }
      setError(err.code === 'auth/too-many-requests'
        ? 'Too many requests. Please wait a while and try again.'
        : err.code === 'auth/network-request-failed'
          ? 'Unable to connect. Please check your connection and try again.'
          : err.code === 'auth/invalid-email'
            ? 'Enter a valid email address.'
            : err.message === 'Password reset is unavailable right now. Please try again later.'
              ? err.message
              : 'Unable to send the reset email. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth-page mx-auto w-full max-w-[520px] px-6 pb-16 pt-12 sm:px-10 lg:pt-14">
      <Card as="section" className="auth-form-card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-white">Reset your password</h1>
        {sent ? (
          <p role="status" className="mt-5 text-sm leading-6 text-slate-200">
            If an account uses that email, a password reset link is on its way. Check your inbox and spam folder, then open the link to set a new password.
          </p>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-400">Enter your account email and we’ll send you a secure reset link.</p>
            {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <Input label="Email" name="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
              <Button type="submit" disabled={busy} className="min-h-[52px] w-full">
                {busy ? 'Sending…' : 'Send reset link'}
              </Button>
            </form>
          </>
        )}
        <Link to="/login" className="mt-6 inline-block text-sm text-teal-300 hover:text-teal-200">Back to log in</Link>
      </Card>
    </div>
  )
}
