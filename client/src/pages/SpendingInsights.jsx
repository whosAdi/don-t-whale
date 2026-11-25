import { useEffect, useMemo, useState } from 'react'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Select from '../components/ui/Select'
import Loader from '../components/ui/Loader'

const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
const typeNames = { game: 'Games', in_game: 'In-game items', subscription: 'Subscriptions', dlc: 'DLC', cosmetic: 'Cosmetics' }
const monthKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`

export default function SpendingInsights() {
  const [range, setRange] = useState(6)
  const [months, setMonths] = useState(null)
  const [budget, setBudget] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const now = new Date()
    const keys = Array.from({ length: range }, (_, index) => monthKey(new Date(now.getFullYear(), now.getMonth() - (range - index - 1), 1)))
    Promise.all([Promise.all(keys.map((month) => api.get('/expenses', { params: { month } }))), api.get('/budget/current')])
      .then(([responses, budgetResponse]) => {
        if (!active) return
        setMonths(responses.map((response, index) => ({ month: keys[index], ...response.data.data })))
        setBudget(budgetResponse.data.data)
        setError('')
      })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Unable to load spending insights.') })
    return () => { active = false }
  }, [range])

  const expenses = useMemo(() => (months || []).flatMap((month) => month.expenses || []), [months])
  const byType = useMemo(() => expenses.reduce((result, expense) => {
    result[expense.type] = (result[expense.type] || 0) + Number(expense.amount)
    return result
  }, {}), [expenses])
  const max = Math.max(1, ...(months || []).map((month) => Number(month.totals?.amount || 0)))
  const exportCsv = () => {
    const rows = [['Date', 'Title', 'Type', 'Amount'], ...expenses.map((expense) => [String(expense.expense_date).slice(0, 10), expense.title, expense.type, expense.amount])]
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'dont-whale-spending.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  return <div className="product-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Spending insights.</h1>
    <p className="mt-3 text-slate-400">See patterns at your own pace.</p>
    <div className="mt-8 flex flex-wrap items-end gap-4">
      <div className="w-64"><Select label="Date range" value={range} onChange={(event) => { setMonths(null); setRange(Number(event.target.value)) }}><option value={3}>Last 3 months</option><option value={6}>Last 6 months</option><option value={12}>Last 12 months</option></Select></div>
      <Button onClick={exportCsv} disabled={!months || !expenses.length} className="min-h-[72px]">Export CSV</Button>
    </div>
    {error ? <Card className="mt-8 p-6 text-rose-300" role="alert">{error}</Card> : !months ? <Card className="mt-8 p-6"><Loader label="Loading spending insights…" /></Card> : <>
      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
        <Card className="p-6"><h2 className="text-xl font-bold">Spending by month</h2><div className="mt-6 flex h-36 items-end gap-4">{months.map((month) => <div key={month.month} className="flex min-w-0 flex-1 flex-col items-center gap-3"><div className="w-full max-w-8 bg-teal-400" style={{ height: `${Math.max(4, Number(month.totals?.amount || 0) / max * 100)}px` }} title={money(month.totals?.amount)} /><span className="text-xs text-slate-400">{new Date(`${month.month}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' })}</span></div>)}</div></Card>
        <Card className="p-6"><h2 className="text-xl font-bold">Purchase types</h2><div className="mt-5 space-y-3">{Object.entries(byType).length ? Object.entries(byType).sort((a, b) => b[1] - a[1]).map(([type, amount]) => <div key={type} className="flex justify-between gap-4 text-sm"><span>{typeNames[type] || type}</span><span>{money(amount)}</span></div>) : <p className="text-sm text-slate-400">No purchases in this range.</p>}</div></Card>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2"><Card className="p-6"><p className="text-sm text-slate-400">Most spent category</p><h2 className="mt-4 text-xl font-bold">{Object.entries(byType).sort((a, b) => b[1] - a[1])[0]?.[0] ? typeNames[Object.entries(byType).sort((a, b) => b[1] - a[1])[0][0]] : '—'}</h2></Card><Card className="p-6"><p className="text-sm text-slate-400">Budget vs actual this month</p><h2 className="mt-4 text-xl font-bold">{budget?.budget == null ? 'No budget set' : `${money(budget.budget)} / ${money(budget.spent)}`}</h2></Card></div>
    </>}
  </div>
}
