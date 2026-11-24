import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { useAuth } from '../context/useAuth'

const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`

export default function Home() {
  const { user } = useAuth()
  const [summary, setSummary] = useState(null)
  const [expenses, setExpenses] = useState([])
  const [wishlist, setWishlist] = useState(null)

  useEffect(() => {
    let active = true
    const today = new Date()
    const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
    Promise.allSettled([
      api.get('/budget/current'),
      api.get('/expenses', { params: { month } }),
      api.get('/wishlist'),
    ]).then(([budgetResult, expenseResult, wishlistResult]) => {
      if (!active) return
      if (budgetResult.status === 'fulfilled') setSummary(budgetResult.value.data.data)
      if (expenseResult.status === 'fulfilled') setExpenses(expenseResult.value.data.data.expenses || [])
      if (wishlistResult.status === 'fulfilled') setWishlist(wishlistResult.value.data.data.totals)
    })
    return () => { active = false }
  }, [])

  const percent = summary?.percentUsed == null ? null : Math.round(summary.percentUsed)
  const firstName = user?.username?.split(/[ _-]/)[0] || 'there'

  return (
    <div className="mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <h1 className="text-[32px] font-bold leading-tight text-slate-50 sm:text-[40px]"><span className="md:hidden">Hey, </span><span className="hidden md:inline">Good to see you, </span>{firstName}.</h1>
      <p className="mt-2 hidden text-base text-slate-400 md:block">Here&apos;s your gaming money at a glance.</p>

      <div className="mt-6 space-y-5 md:hidden">
        <Card className="p-[18px]">
          <h2 className="text-sm text-slate-400">Monthly budget</h2>
          <p className="mt-4 text-[28px] font-bold text-slate-50">{summary ? money(summary.spent) : '—'} <span className="text-sm font-normal text-slate-400">/ {summary?.budget == null ? 'No limit set' : money(summary.budget)}</span></p>
          {percent != null && <>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-[#1e293b]"><div className={`h-full rounded-full ${percent >= 80 ? 'bg-amber-400' : 'bg-teal-400'}`} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
            <p className={`mt-4 text-sm font-semibold ${percent >= 80 ? 'text-amber-400' : 'text-teal-300'}`}>{summary?.remaining == null ? '—' : money(summary.remaining)} left • {percent}% used</p>
          </>}
        </Card>
        {percent >= 80 && <Card className="p-[18px]">
          <h2 className="text-lg font-bold text-amber-400">Heads up: you&apos;re at {percent}%</h2>
          <p className="mt-4 text-sm text-slate-400">You&apos;re close to your monthly limit. Take a moment before your next purchase.</p>
        </Card>}
        <div className="flex gap-3">
          <Button as={Link} to="/expenses" className="min-h-[100px]">Add expense</Button>
          <Button as={Link} to="/posts" className="min-h-[100px]">Ask players</Button>
        </div>
        <div className="flex flex-wrap gap-5 text-sm font-semibold text-teal-300"><Link to="/reports">Spending insights</Link><Link to="/notifications">Your updates</Link></div>
        <section>
          <h2 className="mb-4 text-xl font-bold text-white">Recent expenses</h2>
          <div className="space-y-3">
            {expenses.length ? expenses.slice(0, 2).map((expense) => <Card key={expense.id} className="flex min-h-[100px] items-center justify-between gap-4 p-4">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{expense.title || expense.game_name || 'Purchase'}</p><p className="mt-1 text-xs text-slate-400">{expense.type?.replace('_', ' ')} • {String(expense.expense_date || '').slice(0, 10)}</p></div>
              <p className="shrink-0 text-sm font-semibold">−{money(expense.amount)}</p>
            </Card>) : <Card className="p-4 text-sm text-slate-400">Your recent purchases will appear here.</Card>}
          </div>
        </section>
        <Card className="p-[18px]">
          <h2 className="text-lg font-bold text-white">Ask before you buy</h2>
          <p className="mt-4 text-sm text-sky-400">See what the community thinks before your next purchase.</p>
        </Card>
      </div>

      <div className="hidden md:block">

      <div className="mt-8 grid gap-6 sm:grid-cols-3 lg:max-w-[768px]">
        <Stat label="Spent this month" value={summary ? money(summary.spent) : '—'} detail={percent == null ? 'Set a monthly budget' : `${percent}% of budget`} />
        <Stat label="Remaining" value={summary?.remaining == null ? '—' : money(summary.remaining)} detail="Until month-end" />
        <Stat label="Wishlist value" value={wishlist ? money(wishlist.target_total) : '—'} detail={wishlist ? `${wishlist.count} saved items` : 'Your saved items'} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.12fr_0.88fr]">
        <div className="space-y-8">
          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-50">Monthly budget</h2>
            <p className="mt-4 text-3xl font-bold text-slate-50">
              {summary ? money(summary.spent) : '—'} <span className="text-slate-400">/ {summary?.budget == null ? 'No limit set' : money(summary.budget)}</span>
            </p>
            <p className={`mt-4 text-sm ${percent >= 80 ? 'text-amber-400' : 'text-teal-300'}`}>
              {percent == null ? 'Choose a comfortable monthly limit.' : `${percent}% used${percent >= 80 ? ' • You’re getting close to your limit.' : ''}`}
            </p>
            <Button as={Link} to="/budget" className="mt-4">View budget</Button>
          </Card>

          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-50">Recent expenses</h2>
            {expenses.length ? (
              <div className="mt-4 space-y-3">
                {expenses.slice(0, 2).map((expense) => (
                  <div key={expense.id} className="flex items-center justify-between gap-4 rounded-xl border border-[#1e293b] p-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-50">{expense.title || expense.game_name || 'Purchase'}</p>
                      <p className="mt-1 text-xs text-slate-400">{expense.type?.replace('_', ' ')} • {String(expense.expense_date || '').slice(0, 10)}</p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold">−{money(expense.amount)}</p>
                  </div>
                ))}
              </div>
            ) : <p className="mt-4 text-sm text-slate-400">Your recent purchases will appear here.</p>}
          </Card>
        </div>

        <div className="space-y-8">
          <Card className="p-6">
            <h2 className="text-lg font-bold text-slate-50">What would you like to do?</h2>
            <div className="mt-4 flex flex-col items-start gap-3">
              <Button as={Link} to="/expenses">Add expense</Button>
              <Link to="/posts" className="min-h-8 text-sm font-semibold text-teal-300 hover:text-teal-200">Ask the community</Link>
              <Link to="/wishlist" className="min-h-8 text-sm font-semibold text-teal-300 hover:text-teal-200">Review wishlist</Link>
              <Link to="/reports" className="min-h-8 text-sm font-semibold text-teal-300 hover:text-teal-200">Spending insights</Link>
            </div>
          </Card>
          <Card className="p-6">
            <h2 className="text-xl font-bold text-slate-50">Ask before you buy</h2>
            <p className="mt-4 text-sm text-sky-400">Get perspectives from players who understand your hobby.</p>
            <Link to="/posts" className="mt-4 inline-flex min-h-8 items-center text-sm font-semibold text-teal-300 hover:text-teal-200">Explore community →</Link>
          </Card>
        </div>
      </div>
      </div>
    </div>
  )
}

function Stat({ label, value, detail }) {
  return <Card className="p-5">
    <p className="text-sm text-slate-400">{label}</p>
    <p className="mt-2 text-2xl font-bold text-slate-50">{value}</p>
    <p className="mt-2 text-xs text-teal-300">{detail}</p>
  </Card>
}
