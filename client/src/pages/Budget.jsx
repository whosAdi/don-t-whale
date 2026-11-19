import { useEffect, useState } from 'react'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import EmptyState from '../components/ui/EmptyState'
import Input from '../components/ui/Input'
import Loader from '../components/ui/Loader'
import { useToast } from '../context/useToast'

const formatAmount = (value) =>
  new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)

const formatMonth = (month) => {
  const [year, monthNumber] = month.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(year, monthNumber - 1, 1))
}

export default function Budget() {
  const { showToast } = useToast()
  const [summary, setSummary] = useState(null)
  const [amount, setAmount] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api.get('/budget/current')
      .then((response) => {
        if (!active) return
        const data = response.data.data
        setSummary(data)
        setAmount(data.budget === null ? '' : String(data.budget))
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Unable to load your budget.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const response = await api.put('/budget/current', {
        amount: Number(amount),
      })
      setSummary(response.data.data)
      setAmount(String(response.data.data.budget))
      showToast('Monthly budget saved.')
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to save your budget.', 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <Loader label="Loading your monthly budget…" />
      </div>
    )
  }

  if (error && !summary) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
        <EmptyState
          title="Budget unavailable"
          description={error}
          className="py-12"
        />
      </div>
    )
  }

  if (!summary) return null

  const percentUsed =
    summary.percentUsed === null ? null : Number(summary.percentUsed)
  const progressWidth =
    percentUsed === null ? 0 : Math.min(Math.max(percentUsed, 0), 100)
  const warning =
    percentUsed === null
      ? null
      : percentUsed >= 100
        ? {
            title: 'You’ve reached your budget.',
            message: 'You may want to pause and review any additional gaming purchases.',
            color: 'border-rose-400/30 bg-rose-500/10 text-rose-100',
          }
        : percentUsed >= 80
          ? {
              title: 'You’re approaching your budget.',
              message: 'You’ve used at least 80% of your monthly limit.',
              color: 'border-amber-300/30 bg-amber-400/10 text-amber-100',
            }
          : null

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-teal-300">
          Spending with intention
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-white">Monthly budget</h1>
        <p className="mt-2 text-slate-400">
          {formatMonth(summary.month)} · Set a comfortable limit and keep an eye on your spending.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">Spending summary</h2>
          <p className="mt-1 text-sm text-slate-400">
            Your expenses recorded this month
          </p>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <div className="glass-soft rounded-xl p-4">
              <p className="text-sm text-slate-400">Spent</p>
              <p className="mt-2 text-2xl font-bold text-white">
                {formatAmount(summary.spent)}
              </p>
            </div>
            <div className="glass-soft rounded-xl p-4">
              <p className="text-sm text-slate-400">
                {summary.budget === null ? 'Monthly limit' : 'Remaining'}
              </p>
              <p className="mt-2 text-2xl font-bold text-teal-300">
                {summary.budget === null
                  ? 'Not set'
                  : formatAmount(summary.remaining)}
              </p>
            </div>
          </div>

          {summary.budget === null ? (
            <p className="glass-soft mt-5 rounded-xl p-4 text-sm leading-6 text-slate-300">
              Set a monthly limit to see your progress and receive warnings as you approach it.
            </p>
          ) : (
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between gap-4 text-sm">
                <span className="text-slate-300">
                  {percentUsed.toFixed(0)}% used
                </span>
                <span className="text-slate-400">
                  Limit: {formatAmount(summary.budget)}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Monthly budget used"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(Math.max(percentUsed, 0), 100)}
                className="h-2.5 overflow-hidden rounded-full bg-white/10"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    percentUsed >= 100
                      ? 'bg-gradient-to-r from-rose-400 to-rose-300'
                      : percentUsed >= 80
                        ? 'bg-gradient-to-r from-amber-400 to-amber-300'
                        : 'bg-gradient-to-r from-teal-400 to-cyan-300'
                  }`}
                  style={{ width: `${progressWidth}%` }}
                />
              </div>
              {warning && (
                <div
                  role="status"
                  className={`mt-4 rounded-xl border p-4 backdrop-blur-md ${warning.color}`}
                >
                  <p className="font-semibold">{warning.title}</p>
                  <p className="mt-1 text-sm leading-6">{warning.message}</p>
                </div>
              )}
            </div>
          )}

          <p className="mt-5 text-xs text-slate-500">
            {summary.expenseCount} {summary.expenseCount === 1 ? 'expense' : 'expenses'} recorded.
            Amounts use the same currency as your expense entries.
          </p>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold text-white">
            {summary.budget === null ? 'Set your budget' : 'Update your budget'}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-400">
            Choose a monthly amount that feels right for you. You can change it at any time.
          </p>
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <Input
              label="Monthly limit"
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              placeholder="e.g. 50.00"
              required
            />
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save monthly budget'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
