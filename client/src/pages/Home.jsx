import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { useAuth } from '../context/useAuth'
import CompleteProfileCard from '../components/profile/CompleteProfileCard'
import { needsProfileSetup } from '../utils/profileSetup'

const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`

export default function Home() {
  const { user } = useAuth()
  const [profileCardClosed, setProfileCardClosed] = useState(false)
  const [summary, setSummary] = useState(null)
  const [expenses, setExpenses] = useState([])
  const [wishlist, setWishlist] = useState(null)
  const [highlights, setHighlights] = useState([])
  const [trending, setTrending] = useState([])

  useEffect(() => {
    let active = true
    const today = new Date()
    const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
    Promise.allSettled([
      api.get('/budget/current'),
      api.get('/expenses', { params: { month } }),
      api.get('/wishlist'),
      api.get('/posts', { params: { type: 'evaluation', sort: 'trending', limit: 3 } }),
    ]).then(([budgetResult, expenseResult, wishlistResult, postsResult]) => {
      if (!active) return
      if (budgetResult.status === 'fulfilled') setSummary(budgetResult.value.data.data)
      if (expenseResult.status === 'fulfilled') setExpenses(expenseResult.value.data.data.expenses || [])
      if (wishlistResult.status === 'fulfilled') {
        setWishlist(wishlistResult.value.data.data.totals)
        setHighlights(wishlistResult.value.data.data.items.filter((item) => item.status === 'wishlist').slice(0, 3))
      }
      if (postsResult.status === 'fulfilled') setTrending(postsResult.value.data.data.posts || [])
    })
    return () => { active = false }
  }, [])

  const percent = summary?.percentUsed == null ? null : Math.round(summary.percentUsed)
  const firstName = user?.username?.split(/[ _-]/)[0] || 'there'

  return (
    <>
    <CompleteProfileCard open={needsProfileSetup(user) && !profileCardClosed} onClose={() => setProfileCardClosed(true)} />
    <div className="product-page product-home mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <h1 className="text-[32px] font-bold leading-tight text-slate-50 sm:text-[40px]">Good to see you, {firstName}.</h1>
      <p className="mt-2 text-base text-slate-400">Your spending and saved ideas, all in one place.</p>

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
          <Button as={Link} to="/expenses" className="min-h-[100px]">Add purchase</Button>
          <Button as={Link} to="/posts" className="min-h-[100px]">Ask players</Button>
        </div>
        <div className="flex flex-wrap gap-5 text-sm font-semibold text-teal-300"><Link to="/reports">Spending insights</Link><Link to="/notifications">Your updates</Link></div>
        <section>
          <h2 className="mb-4 text-xl font-bold text-white">Recent purchases</h2>
          <div className="space-y-3">
            {expenses.length ? expenses.slice(0, 2).map((expense) => <Card key={expense.id} className="flex min-h-[100px] items-center justify-between gap-4 p-4">
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{expense.title || expense.game_name || 'Purchase'}</p><p className="mt-1 text-xs text-slate-400">{expense.type?.replace('_', ' ')} • {String(expense.expense_date || '').slice(0, 10)}</p></div>
              <p className="shrink-0 text-sm font-semibold">−{money(expense.amount)}</p>
            </Card>) : <Card className="p-4 text-sm text-slate-400">Your recent purchases will appear here.</Card>}
          </div>
        </section>
        <WishlistHighlights items={highlights} />
        <TrendingEvaluations posts={trending} />
        <Card className="p-[18px]">
          <h2 className="text-lg font-bold text-white">Ask before you buy</h2>
          <p className="mt-4 text-sm text-sky-400">See what the community thinks before your next purchase.</p>
        </Card>
      </div>

      <div className="hidden md:block">

      <div className="mt-10 grid gap-5 sm:grid-cols-3">
        <Stat label="Spent this month" value={summary ? money(summary.spent) : '—'} detail={percent == null ? 'Set a monthly budget' : `${percent}% of budget`} />
        <Stat label="Remaining" value={summary?.remaining == null ? '—' : money(summary.remaining)} detail="Until month-end" />
        <Stat label="Wishlist value" value={wishlist ? money(wishlist.target_total) : '—'} detail={wishlist ? `${wishlist.count} saved items` : 'Your saved items'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(300px,.85fr)]">
        <div className="space-y-6">
          <WishlistHighlights items={highlights} />
          <TrendingEvaluations posts={trending} />
          <Card as="section" className="p-7">
            <div className="flex items-start justify-between gap-4"><div><h2 className="text-xl font-bold text-slate-50">Monthly budget</h2><p className="mt-1 text-sm text-slate-400">Your room to spend this month.</p></div><Link to="/budget" className="inline-flex min-h-11 items-center whitespace-nowrap text-sm font-semibold text-teal-300 hover:text-teal-200">View budget <span aria-hidden="true" className="ml-2">↗</span></Link></div>
            <p className="mt-8 font-display text-4xl font-bold tracking-tight text-slate-50">
              {summary ? money(summary.spent) : '—'} <span className="text-base font-normal tracking-normal text-slate-400">of {summary?.budget == null ? 'no limit set' : money(summary.budget)}</span>
            </p>
            {percent != null && <div className="mt-6 h-2.5 overflow-hidden rounded-full bg-slate-700/70" role="progressbar" aria-label="Monthly budget used" aria-valuenow={Math.max(0, Math.min(percent, 100))} aria-valuemin={0} aria-valuemax={100}><div className={`h-full rounded-full ${percent >= 80 ? 'bg-amber-400' : 'bg-teal-400'}`} style={{ width: `${Math.max(0, Math.min(percent, 100))}%` }} /></div>}
            <p className={`mt-4 text-sm font-medium ${percent >= 80 ? 'text-amber-300' : 'text-teal-300'}`}>
              {percent == null ? 'Choose a comfortable monthly limit.' : `${summary?.remaining == null ? '—' : money(summary.remaining)} left · ${percent}% used${percent >= 80 ? ' · Close to your limit' : ''}`}
            </p>
          </Card>

          <Card as="section" className="p-7">
            <div className="flex items-center justify-between gap-4"><h2 className="text-xl font-bold text-slate-50">Recent purchases</h2><Link to="/expenses" className="inline-flex min-h-11 items-center text-sm font-semibold text-teal-300 hover:text-teal-200">See all</Link></div>
            {expenses.length ? (
              <div className="mt-2 divide-y divide-slate-700/60">
                {expenses.slice(0, 3).map((expense) => (
                  <div key={expense.id} className="flex items-center justify-between gap-4 py-4">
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

        <div className="space-y-6">
          <Card as="section" className="p-7">
            <h2 className="text-xl font-bold text-slate-50">Your next move</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">Quick paths to the things you use most.</p>
            <Button as={Link} to="/expenses" className="mt-6">Add purchase</Button>
            <div className="mt-5 divide-y divide-slate-700/60">
              {[['Review wishlist', '/wishlist'], ['Spending insights', '/reports'], ['Spending history', '/expenses']].map(([label, path]) => <Link key={path} to={path} className="flex min-h-12 items-center justify-between gap-4 text-sm font-medium text-slate-200 hover:text-teal-300"><span>{label}</span><span aria-hidden="true">↗</span></Link>)}
            </div>
          </Card>
          <Card as="section" className="border-teal-400/20 bg-teal-400/[0.06] p-7">
            <h2 className="text-xl font-bold text-slate-50">Ask before you buy</h2>
            <p className="mt-3 text-sm leading-6 text-slate-300">Get perspectives from players who understand your hobby.</p>
            <Link to="/posts" className="mt-5 inline-flex min-h-11 items-center text-sm font-semibold text-teal-300 hover:text-teal-200">Explore community <span aria-hidden="true" className="ml-2">↗</span></Link>
          </Card>
        </div>
      </div>
      </div>
    </div>
    </>
  )
}

function Stat({ label, value, detail }) {
  return <Card className="p-6">
    <p className="text-sm font-medium text-slate-400">{label}</p>
    <p className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-50">{value}</p>
    <p className="mt-2 text-xs font-medium text-teal-300">{detail}</p>
  </Card>
}

function WishlistHighlights({ items }) {
  return <Card as="section" className="p-6"><div className="flex items-center justify-between gap-4"><h2 className="text-lg font-bold text-white">Wishlist highlights</h2><Link to="/wishlist" className="text-sm font-semibold text-teal-300 hover:underline">View wishlist</Link></div>
    {items.length ? <div className="mt-4 divide-y divide-slate-700/60">{items.map((item) => <div key={item.id} className="flex items-center justify-between gap-4 py-3"><div className="min-w-0"><p className="truncate font-semibold text-slate-100">{item.title}</p><p className="mt-1 text-xs capitalize text-slate-400">{item.priority || 'medium'} priority</p></div><span className="shrink-0 text-sm text-slate-200">{item.target_price == null ? 'No target' : money(item.target_price)}</span></div>)}</div> : <p className="mt-4 text-sm text-slate-400">Save a game or item to keep it in view here.</p>}
  </Card>
}

function TrendingEvaluations({ posts }) {
  return <Card as="section" className="p-6"><div className="flex items-center justify-between gap-4"><h2 className="text-lg font-bold text-white">Trending evaluations</h2><Link to="/posts" className="text-sm font-semibold text-teal-300 hover:underline">Explore</Link></div>
    {posts.length ? <div className="mt-4 divide-y divide-slate-700/60">{posts.map((post) => <Link key={post.id} to={`/posts/${post.id}`} className="block py-3 hover:text-teal-300"><p className="font-semibold text-slate-100">{post.title}</p><p className="mt-1 text-xs text-slate-400">{post.game_title || post.custom_game_title || 'Community'} · {post.vote_buy_count + post.vote_wait_count + post.vote_save_count} votes</p></Link>)}</div> : <p className="mt-4 text-sm text-slate-400">Community evaluations will appear here as players weigh in.</p>}
  </Card>
}
