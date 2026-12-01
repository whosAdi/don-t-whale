import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Avatar from '../components/ui/Avatar'
import Card from '../components/ui/Card'
import Loader from '../components/ui/Loader'

export default function Members() {
  const [members, setMembers] = useState(null)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/members').then((response) => { if (active) setMembers(response.data.data.members) })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Unable to load members.') })
    return () => { active = false }
  }, [])

  const visible = useMemo(() => members?.filter((member) => member.username.toLowerCase().includes(search.trim().toLowerCase())) || [], [members, search])

  return <div className="product-page mx-auto w-full max-w-[1100px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Find members.</h1>
    <p className="mt-3 text-slate-400">Meet people in the community, follow their updates, or start a conversation.</p>
    <label htmlFor="member-search" className="mt-8 block text-sm font-semibold text-slate-200">Search members</label>
    <input id="member-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by username" className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-slate-100 placeholder:text-slate-500 focus:border-teal-400 focus:outline-none" />
    {error ? <p role="alert" className="mt-6 text-rose-300">{error}</p> : !members ? <Card className="mt-6 p-6"><Loader label="Loading members…" /></Card> : visible.length ? <ul className="mt-6 grid gap-3 sm:grid-cols-2">{visible.map((member) => <li key={member.id}><Card className="flex h-full items-center gap-4 p-4"><Avatar src={member.avatar} name={member.username} size="size-12" /><div className="min-w-0 flex-1"><Link to={`/users/${encodeURIComponent(member.username)}`} className="font-semibold text-white hover:text-teal-300">{member.username}</Link><p className="mt-1 line-clamp-2 text-sm text-slate-400">{member.bio || 'Community member'}</p></div><Link to={`/users/${encodeURIComponent(member.username)}`} className="text-sm font-semibold text-teal-300 hover:underline">View</Link></Card></li>)}</ul> : <Card className="mt-6 p-6 text-sm text-slate-400">{search ? 'No members match your search.' : 'No other members yet.'}</Card>}
  </div>
}
