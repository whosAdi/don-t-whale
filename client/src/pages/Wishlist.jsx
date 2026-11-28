import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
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
import { ratingFromRegret, regretFromRating } from '../utils/rating'
import { askWhaled } from '../api/whaled'

const priorities = [
  ['high', 'High'],
  ['medium', 'Medium'],
  ['low', 'Low'],
]

const expenseTypes = [
  ['game', 'Game'],
  ['in_game', 'In-game purchase'],
  ['subscription', 'Subscription'],
  ['dlc', 'DLC'],
  ['cosmetic', 'Cosmetic'],
]

const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

const emptyWishlistForm = () => ({
  title: '',
  game_name: '',
  item_name: '',
  target_price: '',
  priority: 'medium',
})

const emptyPurchaseForm = (item) => ({
  amount: item?.target_price == null ? '' : String(item.target_price),
  purchase_date: today(),
  expense_type: 'game',
  mood: '',
  regret_rating: '',
})

const emptyCoachAnswers = () => ({ why: '', when: '', tradeoff: '' })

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

export default function Wishlist() {
  const { showToast } = useToast()
  const [items, setItems] = useState([])
  const [totals, setTotals] = useState({ count: 0, target_total: 0 })
  const [games, setGames] = useState([])
  const [availableItems, setAvailableItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [wishlistForm, setWishlistForm] = useState(emptyWishlistForm)
  const [purchaseItem, setPurchaseItem] = useState(null)
  const [purchaseForm, setPurchaseForm] = useState(emptyPurchaseForm(null))
  const [saving, setSaving] = useState(false)
  const [itemToDelete, setItemToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [coachItem, setCoachItem] = useState(null)
  const [coachAnswers, setCoachAnswers] = useState(emptyCoachAnswers)
  const [coachResult, setCoachResult] = useState(null)
  const [coachError, setCoachError] = useState('')
  const [coachBusy, setCoachBusy] = useState(false)

  const selectedGame = useMemo(
    () => games.find((game) => game.title.toLocaleLowerCase() === wishlistForm.game_name.trim().toLocaleLowerCase()),
    [games, wishlistForm.game_name],
  )
  const listedItems = useMemo(
    () => availableItems.filter((item) => selectedGame && String(item.game_id) === String(selectedGame.id)),
    [availableItems, selectedGame],
  )

  const refresh = useCallback(async () => {
    const response = await api.get('/wishlist')
    return response.data.data
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([api.get('/wishlist/options'), refresh()])
      .then(([optionsResponse, data]) => {
        if (!active) return
        setGames(optionsResponse.data.data.games)
        setAvailableItems(optionsResponse.data.data.items)
        setItems(data.items)
        setTotals(data.totals)
        setError('')
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.response?.data?.message || 'Unable to load your wishlist.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [refresh, refreshKey])

  const openCreateModal = () => {
    setEditingItem(null)
    setWishlistForm(emptyWishlistForm())
    setModalOpen(true)
  }

  const openEditModal = (item) => {
    setEditingItem(item)
    setWishlistForm({
      title: item.title,
      game_name: item.game_title || '',
      item_name: item.item_name || '',
      target_price: item.target_price == null ? '' : String(item.target_price),
      priority: item.priority || 'medium',
    })
    setModalOpen(true)
  }

  const updateWishlistForm = (event) => {
    const { name, value } = event.target
    setWishlistForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'game_name' ? { item_name: '' } : {}),
    }))
  }

  const handleWishlistSubmit = async (event) => {
    event.preventDefault()
    const game = games.find(
      (option) => option.title.toLocaleLowerCase() === wishlistForm.game_name.trim().toLocaleLowerCase(),
    )
    const catalogItem = listedItems.find(
      (option) => option.name.toLocaleLowerCase() === wishlistForm.item_name.trim().toLocaleLowerCase(),
    )
    const payload = {
      title: wishlistForm.title.trim(),
      game_id: game?.id ?? null,
      custom_game_title: wishlistForm.game_name.trim() && !game ? wishlistForm.game_name.trim() : null,
      item_id: catalogItem?.id ?? null,
      custom_item_name: wishlistForm.item_name.trim() && !catalogItem ? wishlistForm.item_name.trim() : null,
      target_price: wishlistForm.target_price === '' ? null : Number(wishlistForm.target_price),
      priority: wishlistForm.priority,
    }

    setSaving(true)
    try {
      if (editingItem) {
        await api.patch(`/wishlist/${editingItem.id}`, payload)
        showToast('Wishlist item updated.')
      } else {
        await api.post('/wishlist', payload)
        showToast('Added to your wishlist.')
      }
      setModalOpen(false)
      setEditingItem(null)
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to save wishlist item.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!itemToDelete) return
    setDeleting(true)
    try {
      await api.delete(`/wishlist/${itemToDelete.id}`)
      showToast('Wishlist item removed.')
      setItemToDelete(null)
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to remove wishlist item.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const handlePurchaseSubmit = async (event) => {
    event.preventDefault()
    if (!purchaseItem) return
    setSaving(true)
    try {
      await api.post(`/wishlist/${purchaseItem.id}/purchase`, {
        amount: Number(purchaseForm.amount),
        purchase_date: purchaseForm.purchase_date,
        expense_type: purchaseForm.expense_type,
        mood: purchaseForm.mood.trim() || null,
        regret_rating: purchaseForm.regret_rating
          ? Number(purchaseForm.regret_rating)
          : null,
      })
      showToast('Purchase recorded and added to your expenses.')
      setPurchaseItem(null)
      setRefreshKey((key) => key + 1)
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to record this purchase.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const openCoach = (item) => {
    setCoachItem(item)
    setCoachAnswers(emptyCoachAnswers())
    setCoachResult(null)
    setCoachError('')
  }

  const handleCoachSubmit = async (event) => {
    event.preventDefault()
    if (!coachItem || coachBusy) return
    setCoachBusy(true)
    setCoachError('')
    setCoachResult(null)
    try {
      setCoachResult(await askWhaled(coachItem, coachAnswers))
    } catch (requestError) {
      setCoachError(requestError.message || 'Whaled could not respond. Please try again.')
    } finally {
      setCoachBusy(false)
    }
  }

  const activeItems = items.filter((item) => item.status === 'wishlist')
  const purchasedItems = items.filter((item) => item.status === 'purchased')

  return (
    <div className="product-page product-wishlist mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <header className="product-page-header mb-8">
        <div>
          <h1>Wishlist</h1>
          <p>Keep the idea. Decide when it fits.</p>
        </div>
        <Button onClick={openCreateModal} className="product-primary-action">+ Add an item</Button>
      </header>

      <div className="product-pause-banner"><div><h2>A little distance helps.</h2><p>{totals.count} {totals.count === 1 ? 'item is' : 'items are'} waiting for a second look. Your budget has room for a planned purchase when it fits.</p></div><span>Take your time</span></div>

      <div className="product-wishlist-old-summary mb-8 grid items-stretch gap-5 lg:grid-cols-[0.65fr_1.35fr]">
        <Card className="p-6">
          <p className="text-sm text-slate-400">{totals.count} saved items</p>
          <p className="mt-4 text-3xl font-bold text-white">₱ {formatAmount(Number(totals.target_total))}</p>
          <p className="mt-4 text-sm text-slate-400">Potential spend</p>
        </Card>
        <Card className="hidden p-7 lg:block">
          <h2 className="text-xl font-bold text-white">Your next good decision</h2>
          <p className="mt-3 text-sm leading-6 text-slate-400">Target prices help you spot a purchase that feels right.</p>
          <Button onClick={openCreateModal} className="mt-5">Add item</Button>
        </Card>
      </div>
      <Button onClick={openCreateModal} className="mb-6 min-h-[100px] lg:hidden">Add to wishlist</Button>
      <Link to="/history" className="product-history-link mb-6 inline-flex min-h-11 items-center text-sm font-semibold text-teal-300 hover:underline">View purchase history →</Link>

      {error ? (
        <EmptyState title="Wishlist unavailable" description={error} />
      ) : loading ? (
        <Card className="p-6"><Loader label="Loading your wishlist…" /></Card>
      ) : items.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          description="Add a game or item you’re considering and set a target price."
          actionLabel="Add to wishlist"
          onAction={openCreateModal}
        />
      ) : (
        <div className="space-y-8">
          <section aria-labelledby="wishlist-active-heading">
            <h2 id="wishlist-active-heading" className="mb-3 text-lg font-semibold text-white">
              Saved for later
            </h2>
            {activeItems.length === 0 ? (
              <Card className="p-5 text-sm text-slate-400">
                Nothing on your active wishlist right now.
              </Card>
            ) : (
              <div className="product-wishlist-list grid gap-6 md:grid-cols-2">
                {activeItems.map((item) => (
                  <Card key={item.id} className="product-wishlist-card p-4 sm:p-5">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <span className="product-game-tile" aria-hidden="true">{(item.game_title || item.title).split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase()}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="break-words text-lg font-semibold text-white">{item.title}</h3>
                          <span className={`text-xs font-bold uppercase ${item.priority === 'high' ? 'text-amber-400' : 'text-slate-400'}`}>
                            {item.priority || 'medium'} priority
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-slate-400">
                          {[item.game_title, item.item_name].filter(Boolean).join(' · ') || 'No game selected'}
                        </p>
                        <p className="mt-3 text-sm text-slate-300">
                          Target price:{' '}
                          <span className="font-semibold text-teal-300">
                            {item.target_price == null ? 'Not set' : formatAmount(Number(item.target_price))}
                          </span>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 sm:justify-end">
                        {import.meta.env.DEV && <Button variant="secondary" onClick={() => openCoach(item)}>
                          Ask Whaled
                        </Button>}
                        <Button
                          onClick={() => {
                            setPurchaseItem(item)
                            setPurchaseForm(emptyPurchaseForm(item))
                          }}
                        >
                          Mark purchased
                        </Button>
                        <Button variant="secondary" onClick={() => openEditModal(item)}>
                          Edit
                        </Button>
                        <Button variant="danger" onClick={() => setItemToDelete(item)}>
                          Remove
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {purchasedItems.length > 0 && (
            <section aria-labelledby="wishlist-purchased-heading">
              <h2 id="wishlist-purchased-heading" className="mb-3 text-lg font-semibold text-white">
                Purchased
              </h2>
              <div className="space-y-3">
                {purchasedItems.map((item) => (
                  <Card key={item.id} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="font-semibold text-white">{item.title}</h3>
                      <p className="text-sm text-slate-400">
                        {[item.game_title, item.item_name].filter(Boolean).join(' · ') || 'No game selected'}
                      </p>
                      <p className="text-sm text-slate-400">
                        {item.purchase_amount == null
                          ? 'Purchase recorded'
                          : `Paid ${formatAmount(Number(item.purchase_amount))}`}
                        {item.purchase_date ? ` · ${formatDate(item.purchase_date)}` : ''}
                      </p>
                    </div>
                    <span className="text-sm font-medium text-teal-300">Recorded as an expense</span>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <Modal
        open={Boolean(coachItem)}
        onClose={() => { if (!coachBusy) setCoachItem(null) }}
        title={`Whaled · ${coachItem?.title || ''}`}
        size="max-w-2xl"
        className="whaled-dialog"
        footer={<>
          <Button variant="secondary" onClick={() => setCoachItem(null)} disabled={coachBusy}>Close</Button>
          <Button type="submit" form="whaled-form" disabled={coachBusy}>
            {coachBusy ? 'Thinking…' : 'Reflect with Whaled'}
          </Button>
        </>}
      >
        <p className="mb-5 text-sm leading-6 text-slate-300">Pause for a moment. Whaled uses Llama on this computer to compare your answers with your target price, this month&apos;s budget, and recent spending.</p>
        <form id="whaled-form" onSubmit={handleCoachSubmit} className="space-y-4">
          {[
            ['why', 'What makes you want this item now?'],
            ['when', 'When do you expect to use or play it?'],
            ['tradeoff', 'What would you delay or give up to make room for it?'],
          ].map(([key, question]) => <div key={key} className="space-y-1.5">
            <label htmlFor={`whaled-${key}`} className="block text-sm font-medium text-slate-200">{question}</label>
            <textarea
              id={`whaled-${key}`}
              value={coachAnswers[key]}
              onChange={(event) => {
                setCoachAnswers((current) => ({ ...current, [key]: event.target.value }))
                setCoachResult(null)
                setCoachError('')
              }}
              maxLength={300}
              rows={2}
              required
              className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-slate-100 focus:border-teal-400 focus:outline-none focus:ring-2 focus:ring-teal-400/20"
            />
          </div>)}
        </form>
        {coachError && <p role="alert" className="mt-5 rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-200">{coachError}</p>}
        {coachResult && <section aria-label="Whaled's take" className="whaled-result mt-6 space-y-4 rounded-xl border border-teal-400/25 bg-teal-400/5 p-5">
          <h3 className="text-lg font-semibold text-white">Whaled&apos;s take</h3>
          <p className="text-sm leading-6 text-slate-200">{coachResult.reflection}</p>
          <div><h4 className="text-sm font-semibold text-teal-300">The tradeoff</h4><p className="mt-1 text-sm leading-6 text-slate-200">{coachResult.tradeoff}</p></div>
          <div><h4 className="text-sm font-semibold text-teal-300">A next step</h4><p className="mt-1 text-sm leading-6 text-slate-200">{coachResult.next_step}</p></div>
        </section>}
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => {
          if (!saving) {
            setModalOpen(false)
            setEditingItem(null)
          }
        }}
        title={editingItem ? 'Edit wishlist item' : 'Add to wishlist'}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false)
                setEditingItem(null)
              }}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" form="wishlist-form" disabled={saving}>
              {saving ? 'Saving…' : editingItem ? 'Save changes' : 'Add item'}
            </Button>
          </>
        }
      >
        <form id="wishlist-form" onSubmit={handleWishlistSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Wishlist item"
              name="title"
              value={wishlistForm.title}
              onChange={updateWishlistForm}
              maxLength={150}
              required
              placeholder="e.g. A new game or expansion"
            />
          </div>
          <div>
            <Input
            label="Game (optional)"
            name="game_name"
            value={wishlistForm.game_name}
            onChange={updateWishlistForm}
            maxLength={150}
            placeholder="Type a game"
            />
          </div>
          <div>
            <Input
            label="Catalog item (optional)"
            name="item_name"
            value={wishlistForm.item_name}
            onChange={updateWishlistForm}
            maxLength={150}
            placeholder="Type an item or choose a suggestion"
            list="wishlist-item-options"
            />
            <datalist id="wishlist-item-options">
              {listedItems.map((item) => <option key={item.id} value={item.name} />)}
            </datalist>
          </div>
          <Input
            label="Target price (optional)"
            name="target_price"
            type="number"
            min="0"
            step="0.01"
            value={wishlistForm.target_price}
            onChange={updateWishlistForm}
            placeholder="0.00"
          />
          <Select
            label="Priority"
            name="priority"
            value={wishlistForm.priority}
            onChange={updateWishlistForm}
          >
            {priorities.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
        </form>
      </Modal>

      <Modal
        open={Boolean(purchaseItem)}
        onClose={() => {
          if (!saving) setPurchaseItem(null)
        }}
        title={`Record purchase${purchaseItem ? ` · ${purchaseItem.title}` : ''}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setPurchaseItem(null)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="purchase-form" disabled={saving}>
              {saving ? 'Recording…' : 'Record purchase'}
            </Button>
          </>
        }
      >
        <form
          id="purchase-form"
          onSubmit={handlePurchaseSubmit}
          className="grid gap-4 sm:grid-cols-2"
        >
          <Input
            label="Amount paid"
            name="amount"
            type="number"
            min="0.01"
            step="0.01"
            value={purchaseForm.amount}
            onChange={(event) => setPurchaseForm((form) => ({ ...form, amount: event.target.value }))}
            required
          />
          <Input
            label="Purchase date"
            name="purchase_date"
            type="date"
            value={purchaseForm.purchase_date}
            onChange={(event) => setPurchaseForm((form) => ({ ...form, purchase_date: event.target.value }))}
            required
          />
          <Select
            label="Expense type"
            name="expense_type"
            value={purchaseForm.expense_type}
            onChange={(event) => setPurchaseForm((form) => ({ ...form, expense_type: event.target.value }))}
          >
            {expenseTypes.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Select
            label="Rating (optional)"
            name="regret_rating"
            value={ratingFromRegret(purchaseForm.regret_rating)}
            onChange={(event) => setPurchaseForm((form) => ({ ...form, regret_rating: regretFromRating(event.target.value) ?? '' }))}
          >
            <option value="">Not rated</option>
            {[1, 2, 3, 4, 5].map((rating) => (
              <option key={rating} value={rating}>{rating} / 5</option>
            ))}
          </Select>
          <Input
            label="How do you feel? (optional)"
            name="mood"
            value={purchaseForm.mood}
            onChange={(event) => setPurchaseForm((form) => ({ ...form, mood: event.target.value }))}
            maxLength={30}
            placeholder="e.g. Excited, unsure"
            className="sm:col-span-2"
          />
          <p className="text-sm leading-6 text-slate-400 sm:col-span-2">
            This will add one expense and one purchase record. The wishlist entry will be kept in your purchased history.
          </p>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(itemToDelete)}
        onClose={() => {
          if (!deleting) setItemToDelete(null)
        }}
        onConfirm={handleDelete}
        title="Remove wishlist item?"
        message={`Remove “${itemToDelete?.title || ''}” from your wishlist?`}
        confirmText="Remove item"
        busy={deleting}
      />
    </div>
  )
}
