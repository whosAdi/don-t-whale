import { useCallback, useEffect, useState } from 'react'
import api from '../../api/axios'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Loader from '../../components/ui/Loader'
const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`

export default function Dashboard() {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const loadStats = useCallback(() => {
    api.get('/admin/stats')
      .then((res) => { setStats(res.data.data); setError('') })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load dashboard stats.'))
      .finally(() => setLoading(false))
  }, [])
  useEffect(() => { loadStats() }, [loadStats])

  return <>
    <h1 className="mt-8 text-[32px] font-bold text-white sm:text-[40px]">Platform overview</h1>
    <p className="mt-3 text-slate-400">A clear pulse on spending, participation, and moderation.</p>
    {loading ? <Card className="mt-8 p-6"><Loader label="Loading dashboard stats…" /></Card> : error ? <Card className="mt-8 p-6">
      <h2 className="text-lg font-semibold text-white">Dashboard unavailable</h2>
      <p role="alert" className="mt-2 text-sm text-rose-300">{error}</p>
      <Button variant="secondary" onClick={() => { setLoading(true); setError(''); loadStats() }} className="mt-5">Try again</Button>
    </Card> : stats && <>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total users" value={stats.totalUsers} />
        <Stat label="New this week" value={`+${stats.newUsers}`} />
        <Stat label="Posts" value={stats.totalPosts} />
        <Stat label="Pending reports" value={stats.pendingReports} />
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Card className="min-h-40 p-6"><h2 className="text-lg font-bold text-white">Buy / Wait / Save</h2><div className="mt-4 space-y-3">{['buy', 'wait', 'save'].map((verdict) => { const total = Object.values(stats.votes || {}).reduce((sum, value) => sum + Number(value), 0); const percent = total ? Math.round(Number(stats.votes?.[verdict] || 0) / total * 100) : 0; return <div key={verdict} className="flex items-center gap-3 text-sm capitalize"><span className="w-10 text-teal-300">{verdict}</span><span className="w-9 text-slate-400">{percent}%</span><span className={`h-3 ${verdict === 'wait' ? 'bg-sky-400' : verdict === 'save' ? 'bg-violet-400' : 'bg-teal-400'}`} style={{ width: `${Math.max(percent, 2)}%` }} /></div> })}</div></Card>
        <Card className="min-h-40 p-6"><h2 className="text-lg font-bold text-white">Total tracked spending</h2><p className="mt-4 text-3xl font-bold text-white">{money(stats.trackedSpending)}</p></Card>
      </div>
      <Card className="mt-6 p-6"><h2 className="text-lg font-bold text-white">Needs attention</h2><p className="mt-4 text-sm text-amber-400">{stats.pendingReports} pending {Number(stats.pendingReports) === 1 ? 'report' : 'reports'}</p></Card>
    </>}
  </>
}

function Stat({ label, value }) {
  return <Card className="p-5"><p className="text-3xl font-bold text-white">{value ?? '—'}</p><p className="mt-4 text-sm text-slate-400">{label}</p></Card>
}
