import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import Loader from '../components/ui/Loader'
import { useAuth } from '../context/useAuth'

const avatarUrl = (avatar) => {
  return avatar || null
}

export default function PublicProfile() {
  const { user } = useAuth()
  const viewerId = user?.id
  const { username } = useParams()
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadedUsername, setLoadedUsername] = useState(null)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [activities, setActivities] = useState(null)
  const [activityError, setActivityError] = useState('')
  const [loadedActivityUsername, setLoadedActivityUsername] = useState(null)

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

  useEffect(() => {
    if (!viewerId) return
    let active = true
    api.get(`/profile/${encodeURIComponent(username)}/activity`)
      .then((response) => {
        if (active) { setActivities(response.data.data.activities); setActivityError(''); setLoadedActivityUsername(username) }
      })
      .catch((requestError) => {
        if (active) { setActivities([]); setActivityError(requestError.response?.data?.message || 'Unable to load activity.'); setLoadedActivityUsername(username) }
      })
    return () => { active = false }
  }, [username, viewerId])

  const isLoading = loading || loadedUsername !== username

  return (
    <div className="product-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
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
        <>
        <h1 className="mb-6 text-[32px] font-bold text-white md:hidden">Player profile</h1>
        <Card className="max-w-3xl p-6">
          <div>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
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
              {user?.username === profile.username && <Button as={Link} to="/profile/edit" className="sm:mb-1">Edit profile</Button>}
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
        <Card as="section" className="mt-6 max-w-3xl p-6" aria-label="Recent activity">
          <h2 className="text-xl font-semibold text-white">Recent activity</h2>
          {!user ? <p className="mt-4 text-sm text-slate-400"><Link to="/login" className="text-teal-300 hover:underline">Sign in</Link> to see this player&apos;s public posts and comments.</p>
            : !activities || loadedActivityUsername !== username ? <div className="mt-4"><Loader label="Loading activity…" /></div>
              : activityError ? <p role="alert" className="mt-4 text-sm text-rose-300">{activityError}</p>
                : activities.length ? <ol className="mt-4 divide-y divide-slate-700/60">{activities.map((activity) => (
                  <li key={`${activity.type}-${activity.id}`} className="py-4 first:pt-0 last:pb-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-300">{activity.type === 'post' ? 'Posted' : 'Commented on'}</p>
                    <Link to={`/posts/${activity.post_id}`} className="mt-1 block font-semibold text-white hover:text-teal-300">{activity.title}</Link>
                    {activity.text && <p className="mt-1 line-clamp-2 whitespace-pre-wrap text-sm text-slate-400">{activity.text}</p>}
                    <p className="mt-2 text-xs text-slate-500">{new Date(String(activity.created_at).replace(' ', 'T')).toLocaleDateString()}</p>
                  </li>
                ))}</ol>
                  : <p className="mt-4 text-sm text-slate-400">No public activity yet.</p>}
        </Card>
        </>
      )}
    </div>
  )
}
