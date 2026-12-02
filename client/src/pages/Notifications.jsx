import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Card from '../components/ui/Card'
import Loader from '../components/ui/Loader'

export default function Notifications() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    Promise.all([api.get('/notifications'), api.get('/budget/current')])
      .then(([replies, budget]) => { if (active) setData({ replies: replies.data.data.replies, notices: replies.data.data.notices || [], budget: budget.data.data }) })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Unable to load updates.') })
    return () => { active = false }
  }, [])
  const percent = Number(data?.budget?.percentUsed || 0)
  const readNotice = async (notice) => {
    if (notice.is_read) return
    try { await api.patch(`/notifications/${encodeURIComponent(notice.id)}/read`); setData((current) => ({ ...current, notices: current.notices.map((entry) => entry.id === notice.id ? { ...entry, is_read: 1 } : entry) })); window.dispatchEvent(new Event('dont-whale:notice')) } catch { /* Keep the notice visible if read state cannot be saved. */ }
  }
  return <div className="product-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Your updates.</h1>
    <p className="mt-3 text-slate-400">Replies, evaluation votes, and budget nudges in one place.</p>
    {error ? <Card className="mt-8 p-6 text-rose-300" role="alert">{error}</Card> : !data ? <Card className="mt-8 p-6"><Loader label="Loading updates…" /></Card> : <div className="mt-8 grid items-start gap-8 lg:grid-cols-2">
      <Card className="p-6"><h2 className="text-xl font-bold">Recent updates</h2><div className="mt-4 space-y-4 text-sm">
        {percent >= 80 && !data.notices.some((notice) => notice.type === 'budget_warning' && notice.month === data.budget.month) && <Link to="/budget" className="block text-[#8a5a15] hover:underline">You&apos;ve used {Math.round(percent)}% of your budget</Link>}
        {data.notices.map((notice) => <div key={`notice-${notice.id}`} className={notice.is_read ? 'text-slate-400' : 'text-[#8a5a15]'}><p>{notice.body}</p><div className="mt-1 flex gap-3">{notice.link && <Link to={notice.link} onClick={() => readNotice(notice)} className="text-teal-300 hover:underline">View</Link>}{!notice.is_read && <button onClick={() => readNotice(notice)} className="text-teal-300 hover:underline">Mark read</button>}</div></div>)}
        {data.replies.map((reply) => <Link key={reply.id} to={`/posts/${reply.post_id}`} className="block text-slate-200 hover:text-teal-300">{reply.author} replied to “{reply.post_title}”</Link>)}
        {percent < 80 && data.replies.length === 0 && data.notices.length === 0 && <p className="text-slate-400">No new updates yet.</p>}
      </div></Card>
      <Card className="p-6"><h2 className="text-xl font-bold">Your spending</h2><p className="mt-4 text-sm text-slate-400">{data.budget.expenseCount ? `${data.budget.expenseCount} purchases recorded this month.` : 'No purchases yet. Your first purchase will show up here.'}</p><Link to="/expenses" className="mt-4 inline-block text-sm text-teal-300 hover:underline">View purchases</Link></Card>
    </div>}
  </div>
}
