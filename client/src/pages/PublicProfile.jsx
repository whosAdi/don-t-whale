import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import Loader from '../components/ui/Loader'

const avatarUrl = (avatar) => {
  if (!avatar) return null
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
  return new URL(avatar, apiUrl).toString()
}

export default function PublicProfile() {
  const { username } = useParams()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedUsername, setLoadedUsername] = useState(null)
  const [avatarFailed, setAvatarFailed] = useState(false)

  useEffect(() => {
    let active = true

    api.get(`/profile/${encodeURIComponent(username)}`)
      .then((response) => {
        if (active) {
          setProfile(response.data.data.user)
          setAvatarFailed(false)
          setError('')
          setLoadedUsername(username)
        }
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Unable to load this profile.')
          setProfile(null)
          setLoadedUsername(username)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [username])

  const isLoading = loading || loadedUsername !== username

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      {isLoading ? (
        <Card className="p-6">
          <Loader label="Loading player profile…" />
        </Card>
      ) : error || !profile ? (
        <EmptyState
          title="Player not found"
          description={error || 'This profile may no longer be available.'}
          className="py-12"
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="h-28 bg-linear-to-r from-teal-500/20 via-slate-800 to-slate-900" />
          <div className="px-5 pb-7 sm:px-8">
            <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              {profile.avatar && !avatarFailed ? (
                <img
                  src={avatarUrl(profile.avatar)}
                  alt={`${profile.username}'s avatar`}
                  onError={() => setAvatarFailed(true)}
                  className="size-24 rounded-2xl border-4 border-slate-900 bg-slate-800 object-cover"
                />
              ) : (
                <div
                  aria-label="No profile picture"
                  className="grid size-24 place-items-center rounded-2xl border-4 border-slate-900 bg-slate-800 text-3xl font-bold text-teal-300"
                >
                  {profile.username.slice(0, 1).toUpperCase()}
                </div>
              )}
              <Button as={Link} to="/" variant="secondary" className="sm:mb-1">
                Explore Don&apos;t Whale
              </Button>
            </div>
            <p className="mt-5 text-sm font-medium text-teal-300">Community member</p>
            <h1 className="mt-1 text-3xl font-bold text-white">{profile.username}</h1>
            {profile.preferred_platform && (
              <p className="mt-3 text-sm text-slate-400">
                Plays on <span className="text-slate-200">{profile.preferred_platform}</span>
              </p>
            )}
            <div className="mt-6 border-t border-slate-800 pt-5">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                About
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-200">
                {profile.bio || 'This player has not added a bio yet.'}
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
