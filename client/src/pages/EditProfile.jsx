import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import Loader from '../components/ui/Loader'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'

const avatarUrl = (avatar) => {
  if (!avatar) return null
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
  return new URL(avatar, apiUrl).toString()
}

const glassField =
  'w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm text-slate-100 backdrop-blur-md transition-colors duration-200 placeholder:text-slate-500 hover:border-white/15 focus:border-teal-400/60 focus:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-teal-400/20'

export default function EditProfile() {
  const { user, updateUser } = useAuth()
  const { showToast } = useToast()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [profileBusy, setProfileBusy] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [avatarFile, setAvatarFile] = useState(null)
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' })
  const avatarInputRef = useRef(null)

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
      showToast('Profile updated.')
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
      const response = await api.patch('/profile/me/password', passwords)
      setPasswords({ currentPassword: '', newPassword: '' })
      showToast(response.data.message || 'Password changed.')
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to change your password.', 'error')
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
          <Button as={Link} to="/" variant="secondary" className="mt-5">
            Back to home
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-300">
          Your account
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">Profile settings</h1>
        <p className="mt-2 text-slate-400">
          Keep your community profile up to date and manage your sign-in details.
        </p>
      </div>

      <div className="space-y-6">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Profile details</h2>
          <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4">
            <Input
              label="Username"
              name="username"
              value={profile.username || ''}
              onChange={handleProfileChange}
              minLength={3}
              maxLength={30}
              required
              autoComplete="username"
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
              {profileBusy ? 'Saving…' : 'Save profile'}
            </Button>
          </form>
        </Card>

        <Card className="p-5 sm:p-6">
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

        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Change password</h2>
          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <Input
              label="Current password"
              type="password"
              autoComplete="current-password"
              value={passwords.currentPassword}
              onChange={(event) =>
                setPasswords((current) => ({ ...current, currentPassword: event.target.value }))
              }
              required
            />
            <Input
              label="New password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={passwords.newPassword}
              onChange={(event) =>
                setPasswords((current) => ({ ...current, newPassword: event.target.value }))
              }
              required
            />
            <Button type="submit" variant="secondary" disabled={passwordBusy}>
              {passwordBusy ? 'Changing…' : 'Change password'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
