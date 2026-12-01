import { useEffect, useRef, useState } from 'react'
import { sendPasswordResetEmail } from 'firebase/auth'
import { Link, useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { firebaseAuth } from '../api/firebase'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import Loader from '../components/ui/Loader'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'
import { formatRemaining, isSuspended, suspensionEnd } from '../utils/suspension'
import { needsProfileSetup } from '../utils/profileSetup'

const avatarUrl = (avatar) => {
  return avatar || null
}

const glassField =
  'w-full rounded-xl border border-[#1e293b] bg-[#0f172a] px-4 py-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/20'

export default function EditProfile() {
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()
  const settingUp = needsProfileSetup(user)
  const { showToast } = useToast()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [profileBusy, setProfileBusy] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordEmailSent, setPasswordEmailSent] = useState(false)
  const [avatarFile, setAvatarFile] = useState(null)
  const avatarInputRef = useRef(null)
  const [clock, setClock] = useState(null)

  useEffect(() => {
    if (user?.status !== 'suspended') return undefined
    const interval = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(interval)
  }, [user?.status])

  useEffect(() => {
    let active = true
    api.get('/profile/me')
      .then((response) => {
        if (active) setProfile(response.data.data.user)
      })
      .catch((error) => {
        if (active) setLoadError(error.response?.data?.message || 'Unable to load your profile.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleProfileChange = (event) => {
    const { name, value } = event.target
    setProfile((current) => ({ ...current, [name]: value }))
  }

  const handleProfileSubmit = async (event) => {
    event.preventDefault()
    setProfileBusy(true)
    try {
      const response = await api.patch('/profile/me', {
        username: profile.username,
        bio: profile.bio,
        preferred_platform: profile.preferred_platform,
      })
      const updatedProfile = response.data.data.user
      setProfile(updatedProfile)
      updateUser(updatedProfile)
      showToast(settingUp ? 'Profile ready. Welcome to Don’t Whale!' : 'Profile updated.')
      if (settingUp) navigate('/home', { replace: true })
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to update your profile.', 'error')
    } finally {
      setProfileBusy(false)
    }
  }

  const handleAvatarSubmit = async (event) => {
    event.preventDefault()
    if (!avatarFile) {
      showToast('Choose an image before uploading.', 'error')
      return
    }

    const formData = new FormData()
    formData.append('avatar', avatarFile)
    setAvatarBusy(true)
    try {
      const response = await api.post('/profile/me/avatar', formData)
      const avatar = response.data.data.avatar
      setProfile((current) => ({ ...current, avatar }))
      updateUser({ avatar })
      setAvatarFile(null)
      if (avatarInputRef.current) avatarInputRef.current.value = ''
      showToast('Avatar updated.')
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to upload your avatar.', 'error')
    } finally {
      setAvatarBusy(false)
    }
  }

  const handlePasswordSubmit = async (event) => {
    event.preventDefault()
    setPasswordBusy(true)
    try {
      const email = firebaseAuth?.currentUser?.email
      if (!email) throw new Error('Your account email is unavailable. Please sign in again.')
      await sendPasswordResetEmail(firebaseAuth, email)
      setPasswordEmailSent(true)
    } catch (error) {
      const message = error.code === 'auth/too-many-requests'
        ? 'Too many requests. Please wait a while and try again.'
        : error.code === 'auth/network-request-failed'
          ? 'Unable to connect. Please check your connection and try again.'
          : error.message === 'Your account email is unavailable. Please sign in again.'
            ? error.message
            : 'Unable to send the verification email. Please try again.'
      showToast(message, 'error')
    } finally {
      setPasswordBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Loader label="Loading your profile…" />
      </div>
    )
  }

  if (loadError || !profile) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <Card className="p-6">
          <h1 className="text-xl font-semibold text-white">Profile unavailable</h1>
          <p role="alert" className="mt-2 text-sm text-rose-300">
            {loadError || 'Your profile could not be loaded.'}
          </p>
          {!settingUp && <Button as={Link} to="/" variant="secondary" className="mt-5">Back to home</Button>}
        </Card>
      </div>
    )
  }

  return (
    <div className="product-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <div className="mb-8">
        <h1 className="text-[32px] font-bold text-white sm:text-[40px]">{settingUp ? 'Set up your profile' : <><span className="md:hidden">Your profile</span><span className="hidden md:inline">{profile.username}.</span></>}</h1>
        <p className="mt-2 text-slate-400">
          {settingUp ? 'Choose how you’ll appear to other players. Save your details to continue to your home page.' : `${profile.preferred_platform ? `${profile.preferred_platform} • ` : ''}${profile.bio || 'Make room for the games you actually play.'}`}
        </p>
      </div>

      {clock !== null && isSuspended(user, clock) && <Card className="mb-8 max-w-3xl border-amber-400/30 bg-amber-400/10 p-6" role="status">
        <h2 className="text-lg font-semibold text-amber-100">Account suspended</h2>
        <p className="mt-2 text-sm text-amber-100/90">You can use your profile while the suspension is active. Other areas will reopen when it ends.</p>
        {suspensionEnd(user) && <><p className="mt-3 text-2xl font-bold tabular-nums text-white">{formatRemaining(suspensionEnd(user) - clock)}</p>
          <p className="mt-1 text-xs text-amber-100/80">Ends {new Date(suspensionEnd(user)).toLocaleString()}</p></>}
      </Card>}

      <div className="grid items-start gap-8 lg:grid-cols-2">
        <Card className={`p-6 ${settingUp ? 'lg:col-start-1' : 'lg:col-start-2 lg:row-start-1'}`}>
          <h2 className="text-lg font-semibold text-white">Profile details</h2>
          <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4">
            <Input
              label="Display name"
              name="username"
              value={profile.username || ''}
              onChange={handleProfileChange}
              minLength={3}
              maxLength={30}
              required
              autoComplete="username"
              disabled={isSuspended(user)}
            />
            <div className="space-y-1.5">
              <label htmlFor="bio" className="block text-sm font-medium text-slate-200">
                Bio
              </label>
              <textarea
                id="bio"
                name="bio"
                value={profile.bio || ''}
                onChange={handleProfileChange}
                maxLength={500}
                rows={4}
                placeholder="Tell the community a little about yourself"
                className={glassField}
              />
              <p className="text-right text-xs text-slate-500">
                {(profile.bio || '').length}/500
              </p>
            </div>
            <Input
              label="Preferred platform"
              name="preferred_platform"
              value={profile.preferred_platform || ''}
              onChange={handleProfileChange}
              maxLength={100}
              placeholder="e.g. PC, PlayStation, Xbox"
            />
            <Button type="submit" disabled={profileBusy}>
              {profileBusy ? 'Saving…' : settingUp ? 'Save and continue' : 'Save changes'}
            </Button>
          </form>
        </Card>

        <Card className={`p-6 ${settingUp ? 'lg:col-start-2' : 'lg:col-start-1 lg:row-start-1 lg:mt-24'}`}>
          <h2 className="text-lg font-semibold text-white">Profile picture</h2>
          <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
            {profile.avatar ? (
              <img
                src={avatarUrl(profile.avatar)}
                alt={`${profile.username}'s avatar`}
                onError={() =>
                  setProfile((current) =>
                    current ? { ...current, avatar: null } : current
                  )
                }
                className="size-20 rounded-2xl border border-white/10 bg-white/5 object-cover backdrop-blur-md"
              />
            ) : (
              <div
                aria-label="No profile picture"
                className="grid size-20 place-items-center rounded-2xl border border-white/10 bg-white/10 text-2xl font-bold text-teal-300 backdrop-blur-md"
              >
                {(profile.username || user?.username || '?').slice(0, 1).toUpperCase()}
              </div>
            )}
            <form onSubmit={handleAvatarSubmit} className="flex-1 space-y-3">
              <Input
                label="Upload an image"
                type="file"
                ref={avatarInputRef}
                accept="image/jpeg,image/png,image/gif,image/webp"
                onChange={(event) => setAvatarFile(event.target.files?.[0] || null)}
              />
              <p className="text-xs text-slate-500">JPEG, PNG, GIF, or WebP; maximum 5 MB.</p>
              <Button type="submit" variant="secondary" disabled={avatarBusy}>
                {avatarBusy ? 'Uploading…' : 'Upload avatar'}
              </Button>
            </form>
          </div>
        </Card>

        {!settingUp && <Card className="p-6 lg:col-start-2">
          <h2 className="text-lg font-semibold text-white">Change password</h2>
          <p className="mt-2 text-sm text-slate-400">We’ll email a verification link to your account address. Open it to set a new password.</p>
          {passwordEmailSent && (
            <p role="status" className="mt-4 text-sm text-teal-300">Verification email sent. Check your inbox and spam folder.</p>
          )}
          <form onSubmit={handlePasswordSubmit} className="mt-5">
            <Button type="submit" variant="secondary" disabled={passwordBusy}>
              {passwordBusy ? 'Sending…' : passwordEmailSent ? 'Resend verification email' : 'Email verification link'}
            </Button>
          </form>
        </Card>}
      </div>
    </div>
  )
}
