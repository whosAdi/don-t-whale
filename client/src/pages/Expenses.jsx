import { useCallback, useEffect, useState } from 'react'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import EmptyState from '../components/ui/EmptyState'
import Input from '../components/ui/Input'
import Loader from '../components/ui/Loader'
import Modal from '../components/ui/Modal'
import Select from '../components/ui/Select'
import { useToast } from '../context/useToast'

const expenseTypes = [
  ['game', 'Game'],
  ['in_game', 'In-game purchase'],
  ['subscription', 'Subscription'],
  ['dlc', 'DLC'],
  ['cosmetic', 'Cosmetic'],
]

const currentMonth = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const emptyForm = () => ({
  title: '',
  game_name: '',
  type: 'game',
  amount: '',
  expense_date: today(),
  platform_id: '',
  notes: '',
  regret_rating: '',
  still_playing: true,
})

const formatAmount = (value) =>
  new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)

const formatDate = (value) =>
  new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${String(value).slice(0, 10)}T00:00:00Z`))

const typeLabel = (type) =>
  expenseTypes.find(([value]) => value === type)?.[1] || type

const filtersToParams = (filters) =>
  Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ''),
  )

const glassField =
  'w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm text-slate-100 backdrop-blur-md transition-colors duration-200 placeholder:text-slate-500 hover:border-white/15 focus:border-teal-400/60 focus:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-teal-400/20'

export default function Expenses() {
  const { showToast } = useToast()
  const [filters, setFilters] = useState({
    month: currentMonth(),
    type: '',
    game_name: '',
    platform_id: '',
  })
  const [expenses, setExpenses] = useState([])
  const [totals, setTotals] = useState({ count: 0, amount: 0 })
  const [games, setGames] = useState([])
  const [platforms, setPlatforms] = useState([])
  const [optionsError, setOptionsError] = useState('')
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingExpense, setEditingExpense] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [expenseToDelete, setExpenseToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const loadExpenses = useCallback(async () => {
    const response = await api.get('/expenses', {
      params: filtersToParams(filters),
    })
    return response.data.data
  }, [filters])

  useEffect(() => {
    let active = true
    api.get('/expenses/options')
      .then((response) => {
        if (!active) return
        setGames(response.data.data.games)
        setPlatforms(response.data.data.platforms)
      })
      .catch((error) => {
        if (active) {
          setOptionsError(error.response?.data?.message || 'Unable to load games and platforms.')
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    loadExpenses()
      .then((data) => {
        if (!active) return
        setExpenses(data.expenses)
        setTotals(data.totals)
        setListError('')
      })
      .catch((error) => {
        if (active) {
          setListError(error.response?.data?.message || 'Unable to load expenses.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [loadExpenses, refreshKey])

  const updateFilter = (event) => {
    setLoading(true)
    setListError('')
    setFilters((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
  }

  const openCreateModal = () => {
    setEditingExpense(null)
    setForm(emptyForm())
    setModalOpen(true)
  }

  const openEditModal = (expense) => {
    setEditingExpense(expense)
    setForm({
      title: expense.title,
      game_name: expense.game_title || '',
      type: expense.type,
      amount: String(expense.amount),
      expense_date: String(expense.expense_date).slice(0, 10),
      platform_id: expense.platform_id == null ? '' : String(expense.platform_id),
      notes: expense.notes || '',
      regret_rating: expense.regret_rating == null ? '' : String(expense.regret_rating),
      still_playing: Boolean(expense.still_playing),
    })
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditingExpense(null)
  }

  const handleFormChange = (event) => {
    const { name, value, checked, type } = event.target
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const game = games.find(
      (option) => option.title.toLocaleLowerCase() === form.game_name.trim().toLocaleLowerCase(),
    )
    const payload = {
      title: form.title.trim(),
      game_id: game?.id ?? null,
      custom_game_title: form.game_name.trim() && !game ? form.game_name.trim() : null,
      type: form.type,
      amount: Number(form.amount),
      expense_date: form.expense_date,
      platform_id: form.platform_id ? Number(form.platform_id) : null,
      notes: form.notes.trim() || null,
      regret_rating: form.regret_rating ? Number(form.regret_rating) : null,
      still_playing: form.still_playing,
    }

    setSaving(true)
    try {
      if (editingExpense) {
        await api.patch(`/expenses/${editingExpense.id}`, payload)
        showToast('Expense updated.')
      } else {
        await api.post('/expenses', payload)
        showToast('Expense added.')
      }
      setModalOpen(false)
      setEditingExpense(null)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to save expense.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!expenseToDelete) return
    setDeleting(true)
    try {
      await api.delete(`/expenses/${expenseToDelete.id}`)
      showToast('Expense deleted.')
      setExpenseToDelete(null)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to delete expense.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <header className="mb-8">
        <div>
          <h1 className="text-[32px] font-bold text-white sm:text-[40px]"><span className="md:hidden">Expenses</span><span className="hidden md:inline">Every purchase, one clear picture.</span></h1>
          <p className="mt-2 hidden text-slate-400 md:block">
            Filter your spending and check how purchases felt over time.
          </p>
        </div>
      </header>

      <div className="mb-8 grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[360px_360px_auto]">
        <Input
          label="Month"
          type="month"
          name="month"
          value={filters.month}
          onChange={updateFilter}
        />
        <Select label="Type" name="type" value={filters.type} onChange={updateFilter}>
          <option value="">All types</option>
          {expenseTypes.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </Select>
        <Button onClick={openCreateModal} className="hidden min-h-[72px] w-fit md:inline-flex">Add expense</Button>
        <div className="hidden lg:col-start-1 md:block">
          <Input
          label="Game"
          name="game_name"
          value={filters.game_name}
          onChange={updateFilter}
          maxLength={150}
          placeholder="All games or type a game"
          list="expense-game-filter-options"
          />
          <datalist id="expense-game-filter-options">
            {games.map((game) => <option key={game.id} value={game.title} />)}
          </datalist>
        </div>
        <Select
          label="Platform"
          name="platform_id"
          value={filters.platform_id}
          onChange={updateFilter}
        >
          <option value="">All platforms</option>
          {platforms.map((platform) => (
            <option key={platform.id} value={platform.id}>{platform.name}</option>
          ))}
        </Select>
      </div>

      <div className="mb-6 space-y-5 md:hidden">
        <Card className="p-[18px]"><p className="text-sm text-slate-400">Spent this month</p><p className="mt-4 text-[28px] font-bold text-white">₱ {formatAmount(totals.amount)}</p></Card>
        <Button onClick={openCreateModal} className="min-h-[100px]">Add expense</Button>
      </div>

      {optionsError && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-sm text-rose-200 backdrop-blur-md">
          {optionsError}
        </p>
      )}

      {listError ? (
        <EmptyState title="Expenses unavailable" description={listError} />
      ) : loading ? (
        <Card className="p-6"><Loader label="Loading expenses…" /></Card>
      ) : expenses.length === 0 ? (
        <EmptyState
          title="No expenses match these filters"
          description="Add an expense or adjust the selected filters."
          actionLabel="Add expense"
          onAction={openCreateModal}
        />
      ) : (
        <Card className="p-5 max-md:border-0 max-md:bg-transparent max-md:p-0 sm:p-6">
          <div className="mb-4 hidden grid-cols-[2fr_1fr_1fr_1fr] gap-4 text-xs font-bold uppercase text-slate-400 md:grid">
            <span>Purchase</span><span>Type</span><span>Date</span><span>Amount</span>
          </div>
          <div className="space-y-3">
          {expenses.map((expense) => (
            <div key={expense.id} className="rounded-xl border border-[#1e293b] p-4 sm:p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-words text-lg font-semibold text-white">
                      {expense.title}
                    </h2>
                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 backdrop-blur-md">
                      {typeLabel(expense.type)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-400">
                    {formatDate(expense.expense_date)}
                    {expense.game_title ? ` · ${expense.game_title}` : ''}
                    {expense.platform_name ? ` · ${expense.platform_name}` : ''}
                  </p>
                  {expense.notes && (
                    <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                      {expense.notes}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
                    <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 backdrop-blur-md">
                      Regret: {expense.regret_rating == null ? 'Not rated' : `${expense.regret_rating}/5`}
                    </span>
                    <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 backdrop-blur-md">
                      {expense.still_playing ? 'Still playing' : 'Not playing'}
                    </span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end">
                  <p className="text-xl font-bold text-teal-300">
                    {formatAmount(Number(expense.amount))}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="secondary"
                      onClick={() => openEditModal(expense)}
                      aria-label={`Edit ${expense.title}`}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="danger"
                      onClick={() => setExpenseToDelete(expense)}
                      aria-label={`Delete ${expense.title}`}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
          </div>
          <p className="mt-5 text-sm text-slate-400">{totals.count} purchases • ₱ {formatAmount(totals.amount)} total</p>
        </Card>
      )}

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={editingExpense ? 'Edit expense' : 'Add expense'}
        size="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="expense-form" disabled={saving}>
              {saving ? 'Saving…' : editingExpense ? 'Save changes' : 'Add expense'}
            </Button>
          </>
        }
      >
        <form id="expense-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Expense title"
              name="title"
              value={form.title}
              onChange={handleFormChange}
              maxLength={150}
              required
              placeholder="e.g. New game, battle pass"
            />
          </div>
          <Select
            label="Type"
            name="type"
            value={form.type}
            onChange={handleFormChange}
            required
          >
            {expenseTypes.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Input
            label="Amount"
            name="amount"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.01"
            value={form.amount}
            onChange={handleFormChange}
            required
            placeholder="0.00"
          />
          <Input
            label="Purchase date"
            name="expense_date"
            type="date"
            value={form.expense_date}
            onChange={handleFormChange}
            required
          />
          <div>
            <Input
            label="Game (optional)"
            name="game_name"
            value={form.game_name}
            onChange={handleFormChange}
            maxLength={150}
            placeholder="Type a game or choose a suggestion"
            list="expense-game-options"
            />
            <datalist id="expense-game-options">
              {games.map((game) => <option key={game.id} value={game.title} />)}
            </datalist>
          </div>
          <Select
            label="Platform (optional)"
            name="platform_id"
            value={form.platform_id}
            onChange={handleFormChange}
          >
            <option value="">No platform selected</option>
            {platforms.map((platform) => (
              <option key={platform.id} value={platform.id}>{platform.name}</option>
            ))}
          </Select>
          <Select
            label="Regret rating (optional)"
            name="regret_rating"
            value={form.regret_rating}
            onChange={handleFormChange}
          >
            <option value="">Not rated</option>
            {[1, 2, 3, 4, 5].map((rating) => (
              <option key={rating} value={rating}>{rating} / 5</option>
            ))}
          </Select>
          <label className="glass-soft flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2 text-sm text-slate-200 sm:mt-6">
            <input
              type="checkbox"
              name="still_playing"
              checked={form.still_playing}
              onChange={handleFormChange}
              className="size-4 accent-teal-400"
            />
            I still play this
          </label>
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="expense-notes" className="block text-sm font-medium text-slate-200">
              Notes (optional)
            </label>
            <textarea
              id="expense-notes"
              name="notes"
              value={form.notes}
              onChange={handleFormChange}
              maxLength={5000}
              rows={3}
              className={glassField}
              placeholder="Anything you want to remember about this purchase?"
            />
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(expenseToDelete)}
        onClose={() => {
          if (!deleting) setExpenseToDelete(null)
        }}
        onConfirm={handleDelete}
        title="Delete expense?"
        message={`Delete “${expenseToDelete?.title || ''}”? This cannot be undone.`}
        confirmText="Delete expense"
        busy={deleting}
      />
    </div>
  )
}
