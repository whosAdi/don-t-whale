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

const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`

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
  const [spending, setSpending] = useState(null)
  const [spendingError, setSpendingError] = useState('')
  const [loadedSpendingUsername, setLoadedSpendingUsername] = useState(null)
  const [follow, setFollow] = useState(null)
  const [followBusy, setFollowBusy] = useState(false)
  const [followError, setFollowError] = useState('')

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

  useEffect(() => {
    if (user?.username !== username) return
    let active = true
    api.get('/budget/current')
      .then((response) => {
        if (active) { setSpending(response.data.data); setSpendingError(''); setLoadedSpendingUsername(username) }
      })
      .catch((requestError) => {
        if (active) { setSpending(null); setSpendingError(requestError.response?.data?.message || 'Unable to load spending.'); setLoadedSpendingUsername(username) }
      })
    return () => { active = false }
  }, [username, user?.username])

  useEffect(() => {
    if (!viewerId || !profile?.id) return
    let active = true
    api.get(`/social/${encodeURIComponent(profile.id)}/follows`)
      .then((response) => { if (active) { setFollow({ ...response.data.data, targetId: String(profile.id) }); setFollowError('') } })
      .catch((requestError) => { if (active) setFollowError(requestError.response?.data?.message || 'Unable to load follows.') })
    return () => { active = false }
  }, [profile?.id, viewerId])

  const visibleFollow = follow?.targetId === String(profile?.id) ? follow : null
  const toggleFollow = async () => {
    setFollowBusy(true)
    try {
      const path = `/social/${encodeURIComponent(profile.id)}/follow`
      const response = visibleFollow?.isFollowing ? await api.delete(path) : await api.post(path)
      setFollow({ ...response.data.data, targetId: String(profile.id) })
      setFollowError('')
    } catch (requestError) {
      setFollowError(requestError.response?.data?.message || 'Unable to update follow.')
    } finally {
      setFollowBusy(false)
    }
  }

  const isLoading = loading || loadedUsername !== username
  const isOwnProfile = user?.username === profile?.username
  const percent = spending?.percentUsed == null ? null : Math.round(spending.percentUsed)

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
        <div className={isOwnProfile ? 'grid items-start gap-6 xl:grid-cols-[minmax(0,768px)_minmax(280px,1fr)]' : ''}>
        <div className={isOwnProfile ? 'min-w-0 space-y-6' : 'min-w-0 max-w-3xl space-y-6'}>
        <Card className="p-6">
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
              {isOwnProfile ? <Button as={Link} to="/profile/edit" className="sm:mb-1">Edit profile</Button> : user && <div className="flex flex-wrap gap-2 sm:mb-1">
                <Button onClick={toggleFollow} disabled={!visibleFollow || followBusy} variant={visibleFollow?.isFollowing ? 'secondary' : 'primary'}>{visibleFollow?.isFollowing ? 'Following' : 'Follow'}</Button>
                <Button as={Link} to={`/messages?with=${encodeURIComponent(profile.id)}`} variant="secondary">Message</Button>
              </div>}
            </div>
            <p className="mt-5 text-sm font-medium text-teal-300">Community member</p>
            <h1 className="mt-1 text-3xl font-bold text-white">{profile.username}</h1>
            {user && <p className="mt-3 text-sm text-slate-400"><span className="font-semibold text-slate-100">{visibleFollow?.followerCount ?? '—'}</span> followers · <span className="font-semibold text-slate-100">{visibleFollow?.followingCount ?? '—'}</span> following</p>}
            {followError && <p role="alert" className="mt-2 text-sm text-rose-300">{followError}</p>}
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
        <Card as="section" className="p-6" aria-label="Recent activity">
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
        </div>
        {isOwnProfile && <Card as="section" className="min-w-0 p-6" aria-label="Your spending">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h2 className="text-xl font-semibold text-white">Your spending</h2><p className="mt-1 text-sm text-slate-400">This month at a glance</p></div>
            <Link to="/expenses" className="text-sm font-semibold text-teal-300 hover:underline">View spending</Link>
          </div>
          {loadedSpendingUsername !== username ? <div className="mt-6"><Loader label="Loading spending…" /></div>
            : spendingError ? <p role="alert" className="mt-6 text-sm text-rose-300">{spendingError}</p>
              : <>
                <p className="mt-8 text-sm text-slate-400">Spent this month</p>
                <p className="mt-2 font-display text-4xl font-bold tracking-tight text-white">{money(spending?.spent)}</p>
                <p className="mt-2 text-sm text-slate-400">{spending?.budget == null ? 'No monthly limit set' : `of ${money(spending.budget)} budget`}</p>
                {percent != null && <>
                  <div className="mt-6 h-2.5 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="Monthly budget used" aria-valuenow={Math.max(0, Math.min(percent, 100))} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`h-full rounded-full ${percent >= 80 ? 'bg-amber-400' : 'bg-teal-600'}`} style={{ width: `${Math.max(0, Math.min(percent, 100))}%` }} />
                  </div>
                  <p className="mt-3 text-sm font-semibold text-teal-300">{money(spending.remaining)} left · {percent}% used</p>
                </>}
                <Link to="/reports" className="mt-8 inline-block text-sm font-semibold text-teal-300 hover:underline">See spending insights ↗</Link>
              </>}
        </Card>}
        </div>
        </>
      )}
    </div>
  )
}
