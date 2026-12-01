import { useEffect, useRef, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Select from '../components/ui/Select'
import Loader from '../components/ui/Loader'
import { ratingFromRegret } from '../utils/rating'
import { requestMonthlyRecap } from '../utils/monthlyRecap'

const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
const colors = ['#2dd4bf', '#38bdf8', '#fbbf24', '#a78bfa', '#fb7185', '#94a3b8']
const chartText = { fill: '#94a3b8', fontSize: 12 }
const tooltipStyle = { background: '#0f172a', border: '1px solid #334155', borderRadius: 12, color: '#f8fafc' }
const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const monthsAgo = (count) => {
  const date = new Date()
  date.setDate(1)
  date.setMonth(date.getMonth() - count + 1)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-01`
}
const csvCell = (value) => {
  const text = String(value ?? '')
  const safe = /^[=+@-]/.test(text) ? `'${text}` : text
  return `"${safe.replaceAll('"', '""')}"`
}

export default function SpendingInsights() {
  const [range, setRange] = useState('all')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [report, setReport] = useState(null)
  const [error, setError] = useState('')
  const [recap, setRecap] = useState('')
  const [recapError, setRecapError] = useState('')
  const [recapBusy, setRecapBusy] = useState(false)
  const recapRequest = useRef(0)

  useEffect(() => {
    let active = true
    api.get('/reports/spending', { params: { start, end } })
      .then((response) => { if (active) { setReport(response.data.data); setError('') } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Unable to load spending insights.') })
    return () => { active = false; recapRequest.current += 1 }
  }, [start, end])

  const clearRecap = () => {
    recapRequest.current += 1
    setRecap('')
    setRecapError('')
    setRecapBusy(false)
  }
  const changeRange = (value) => {
    clearRecap()
    setRange(value)
    if (value === 'all') { setReport(null); setStart(''); setEnd('') }
    else if (value !== 'custom') { setReport(null); setStart(monthsAgo(Number(value))); setEnd(today()) }
  }
  const exportCsv = () => {
    if (!report) return
    const rows = [['Date', 'Title', 'Game', 'Category', 'Amount', 'Rating'],
      ...report.expenses.map((item) => [String(item.expense_date).slice(0, 10), item.title,
        item.custom_game_title || item.game_title || '', item.type, item.amount, ratingFromRegret(item.regret_rating)])]
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `dont-whale-spending-${start || 'all'}-${end || 'all'}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  const latest = report?.byMonth.at(-1)
  const generateRecap = async () => {
    const requestId = ++recapRequest.current
    setRecapBusy(true)
    setRecapError('')
    try {
      const summary = await requestMonthlyRecap(report)
      if (requestId === recapRequest.current) setRecap(summary)
    } catch (requestError) {
      if (requestId === recapRequest.current) setRecapError(requestError.message || 'Unable to generate recap.')
    } finally {
      if (requestId === recapRequest.current) setRecapBusy(false)
    }
  }

  return <div className="product-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Spending insights.</h1>
    <p className="mt-3 text-slate-400">See where the money went, and how those purchases felt afterward.</p>
    <div className="mt-8 flex flex-wrap items-end gap-4">
      <div className="w-48"><Select label="Date range" value={range} onChange={(event) => changeRange(event.target.value)}><option value="all">All time</option><option value="3">Last 3 months</option><option value="6">Last 6 months</option><option value="12">Last 12 months</option><option value="custom">Custom dates</option></Select></div>
      <label className="flex flex-col gap-2 text-sm text-slate-300">From<input type="date" value={start} max={end || undefined} onChange={(event) => { clearRecap(); setReport(null); setRange('custom'); setStart(event.target.value) }} className="min-h-12 rounded-xl border border-slate-700 bg-slate-900 px-3 text-slate-100" /></label>
      <label className="flex flex-col gap-2 text-sm text-slate-300">To<input type="date" value={end} min={start || undefined} onChange={(event) => { clearRecap(); setReport(null); setRange('custom'); setEnd(event.target.value) }} className="min-h-12 rounded-xl border border-slate-700 bg-slate-900 px-3 text-slate-100" /></label>
      <Button onClick={exportCsv} disabled={!report}>Export CSV</Button>
    </div>
    {error ? <Card className="mt-8 p-6 text-rose-300" role="alert">{error}</Card> : !report ? <Card className="mt-8 p-6"><Loader label="Loading spending insights…" /></Card> : <>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Insight label="Spent in range" value={money(report.total)} detail={`${report.count} recorded ${report.count === 1 ? 'expense' : 'expenses'}`} />
        <Insight label="Budget vs actual" value={latest?.budget == null ? 'No budget set' : `${money(latest.amount)} / ${money(latest.budget)}`} detail={latest ? `Latest month: ${latest.month}` : 'No spending in this range'} />
        <Insight label="Lowest-rated category" value={report.mostRegrettedCategory || 'Not rated yet'} detail="Lowest average rating" />
        <Insight label="Wishlist total" value={money(report.wishlistTotal)} detail="Current unpurchased items" />
      </div>
      <Card as="section" className="mt-6 p-6" aria-live="polite">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h2 className="text-xl font-bold text-white">Monthly spending recap</h2><p className="mt-1 text-sm text-slate-400">A short summary of the latest month in this report. Monthly totals go to Gemini; Google may use free-tier content to improve its products.</p></div>
          <Button onClick={generateRecap} disabled={!latest || recapBusy}>{recapBusy ? 'Writing recap…' : recap ? 'Regenerate recap' : 'Generate recap'}</Button>
        </div>
        {latest && <p className="mt-5 text-sm text-slate-300">{latest.month}: {money(latest.amount)} spent{latest.budget == null ? '' : ` of ${money(latest.budget)} budget`}</p>}
        {recap && <p className="mt-3 max-w-3xl text-base leading-7 text-white">{recap}</p>}
        {recapError && <p className="mt-3 text-sm text-rose-300" role="alert">{recapError}</p>}
        {!latest && <p className="mt-5 text-sm text-slate-400">Add an expense or budget to see a monthly recap.</p>}
      </Card>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card as="section" className="p-6"><h2 className="text-xl font-bold text-white">Spending by month</h2><p className="mt-1 text-sm text-slate-400">Compare each month with its budget.</p>{report.byMonth.length ? <div className="mt-6 h-72" role="img" aria-label="Monthly spending and budget bar chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={report.byMonth}><CartesianGrid stroke="#1e293b" vertical={false} /><XAxis dataKey="month" tick={chartText} axisLine={false} tickLine={false} /><YAxis tick={chartText} axisLine={false} tickLine={false} width={54} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => money(value)} /><Legend /><Bar name="Actual" dataKey="amount" fill="#2dd4bf" radius={[5, 5, 0, 0]} /><Bar name="Budget" dataKey="budget" fill="#38bdf8" radius={[5, 5, 0, 0]} /></BarChart></ResponsiveContainer></div> : <Empty>No spending or budgets in this range.</Empty>}</Card>
        <Card as="section" className="p-6"><h2 className="text-xl font-bold text-white">Spending by game</h2><p className="mt-1 text-sm text-slate-400">The games that drew the most spending.</p>{report.byGame.length ? <div className="mt-6 h-72" role="img" aria-label="Spending by game bar chart"><ResponsiveContainer width="100%" height="100%"><BarChart data={report.byGame.slice(0, 6)} layout="vertical" margin={{ left: 8, right: 16 }}><CartesianGrid stroke="#1e293b" horizontal={false} /><XAxis type="number" tick={chartText} axisLine={false} tickLine={false} /><YAxis type="category" dataKey="name" tick={chartText} axisLine={false} tickLine={false} width={110} /><Tooltip contentStyle={tooltipStyle} formatter={(value) => money(value)} /><Bar dataKey="amount" name="Spent" fill="#38bdf8" radius={[0, 5, 5, 0]} /></BarChart></ResponsiveContainer></div> : <Empty>Record an expense to see game spending.</Empty>}</Card>
        <Card as="section" className="p-6"><h2 className="text-xl font-bold text-white">Spending by category</h2><p className="mt-1 text-sm text-slate-400">Categories use the expense type you selected.</p>{report.byCategory.length ? <div className="mt-6 h-72" role="img" aria-label="Spending by category pie chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={report.byCategory} dataKey="amount" nameKey="name" innerRadius={60} outerRadius={95} paddingAngle={3}>{report.byCategory.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} />)}</Pie><Tooltip contentStyle={tooltipStyle} formatter={(value) => money(value)} /><Legend /></PieChart></ResponsiveContainer></div> : <Empty>No category spending in this range.</Empty>}</Card>
        <Card as="section" className="p-6"><h2 className="text-xl font-bold text-white">Rating by category</h2><p className="mt-1 text-sm text-slate-400">Average rating from purchases you scored.</p><div className="mt-5 space-y-4">{report.byCategory.filter((item) => item.ratedCount).length ? report.byCategory.filter((item) => item.ratedCount).sort((a, b) => a.averageRegret - b.averageRegret).map((item) => <div key={item.name}><div className="flex justify-between gap-4 text-sm"><span>{item.name}</span><span>{ratingFromRegret(item.averageRegret).toFixed(1)} / 5</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-amber-400" style={{ width: `${ratingFromRegret(item.averageRegret) / 5 * 100}%` }} /></div></div>) : <Empty>Rate a purchase to see category ratings.</Empty>}</div></Card>
      </div>
    </>}
  </div>
}

function Insight({ label, value, detail }) {
  return <Card className="p-5"><p className="text-sm text-slate-400">{label}</p><p className="mt-3 text-xl font-bold text-white">{value}</p><p className="mt-2 text-xs text-teal-300">{detail}</p></Card>
}

function Empty({ children }) { return <p className="mt-8 text-sm text-slate-400">{children}</p> }
