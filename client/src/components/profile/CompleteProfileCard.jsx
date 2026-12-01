import { useEffect, useState } from 'react'
import api from '../../api/axios'
import { useAuth } from '../../context/useAuth'
import { useToast } from '../../context/useToast'
import Button from '../ui/Button'
import Input from '../ui/Input'
import Modal from '../ui/Modal'

export default function CompleteProfileCard({ open, onClose }) {
  const { user, updateUser } = useAuth()
  const { showToast } = useToast()
  const [profile, setProfile] = useState(null)
  const [avatarFile, setAvatarFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return undefined
    let active = true
    api.get('/profile/me').then((response) => {
      const account = response.data.data.user
      if (active) {
        const googleName = String(account.google_name || '').trim().slice(0, 30)
        setProfile({ ...account, username: googleName.length >= 3 ? googleName : account.username })
      }
    }).catch((failure) => {
      if (active) setError(failure.response?.data?.message || 'Unable to load your profile.')
    })
    return () => { active = false }
  }, [open])

  const handleSave = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      if (avatarFile) await api.post('/profile/me/avatar', new FormData(event.currentTarget))
      const response = await api.patch('/profile/me', {
        username: profile.username,
        bio: profile.bio || '',
        preferred_platform: profile.preferred_platform || '',
      })
      updateUser(response.data.data.user)
      showToast('Profile complete. Welcome to Don’t Whale!')
      onClose()
    } catch (failure) {
      setError(failure.response?.data?.message || 'Unable to save your profile.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Edit Profile / Complete Your Information" size="max-w-xl">
      <p className="mb-5 text-sm text-slate-300">Review the details from Google and add anything you want other players to know.</p>
      {error && <p role="alert" className="mb-4 text-sm text-rose-300">{error}</p>}
      {!profile ? <p className="text-sm text-slate-300">Loading your profile…</p> : (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            {profile.avatar ? <img src={profile.avatar} alt="Your Google profile" className="size-16 rounded-xl object-cover" /> : <div className="grid size-16 place-items-center rounded-xl bg-teal-400/20 text-xl text-teal-200">{profile.username?.slice(0, 1).toUpperCase()}</div>}
            <div className="min-w-0 flex-1"><Input label="Change photo (up to 500 KiB)" name="avatar" type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(event) => setAvatarFile(event.target.files?.[0] || null)} /></div>
          </div>
          <Input label="Display name" name="username" value={profile.username || ''} onChange={(event) => setProfile({ ...profile, username: event.target.value })} minLength={3} maxLength={30} required />
          <Input label="Email" type="email" value={user?.email || profile.email || ''} readOnly />
          <div>
            <label htmlFor="complete-profile-bio" className="mb-1.5 block text-sm font-medium text-slate-200">Bio</label>
            <textarea id="complete-profile-bio" value={profile.bio || ''} onChange={(event) => setProfile({ ...profile, bio: event.target.value })} maxLength={500} rows={3} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-100" />
          </div>
          <Input label="Preferred platform" value={profile.preferred_platform || ''} onChange={(event) => setProfile({ ...profile, preferred_platform: event.target.value })} maxLength={100} placeholder="e.g. PC, PlayStation, Xbox" />
          <Button type="submit" disabled={busy} className="w-full">{busy ? 'Saving…' : 'Save profile'}</Button>
        </form>
      )}
    </Modal>
  )
}
