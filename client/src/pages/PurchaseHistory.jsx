import { useEffect, useState } from 'react'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Loader from '../components/ui/Loader'
import Select from '../components/ui/Select'
import { useToast } from '../context/useToast'
import { ratingFromRegret, regretFromRating } from '../utils/rating'

const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`

export default function PurchaseHistory() {
  const { showToast } = useToast()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({ regret_rating: '', still_playing: true })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/wishlist')
      .then((response) => { if (active) setItems(response.data.data.items.filter((item) => item.status === 'purchased')) })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Unable to load purchases.') })
    return () => { active = false }
  }, [])

  const openEdit = (item) => {
    setEditing(item.id)
    setForm({ regret_rating: item.regret_rating == null ? '' : String(item.regret_rating), still_playing: Boolean(item.still_playing) })
  }
  const save = async (item) => {
    if (!item.expense_id) return
    setSaving(true)
    try {
      const payload = { still_playing: form.still_playing, regret_rating: form.regret_rating ? Number(form.regret_rating) : null }
      await api.patch(`/wishlist/${item.id}/check-in`, payload)
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, ...payload } : entry))
      setEditing(null)
      showToast('Check-in updated.')
    } catch (requestError) { showToast(requestError.response?.data?.message || 'Unable to update check-in.', 'error') }
    finally { setSaving(false) }
  }

  return <div className="product-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">How did it feel?</h1>
    <p className="mt-3 text-slate-400">A little hindsight makes the next choice easier.</p>
    {error ? <Card className="mt-8 p-6 text-rose-300" role="alert">{error}</Card> : !items ? <Card className="mt-8 p-6"><Loader label="Loading purchases…" /></Card> : items.length ? <div className="mt-8 grid gap-6 md:grid-cols-2">{items.map((item) => <Card key={item.id} className="p-6">
      <p className="text-sm text-slate-400">{item.purchase_date ? new Date(item.purchase_date).toLocaleDateString() : 'Purchase'} • {money(item.purchase_amount)}</p>
      <h2 className="mt-4 text-xl font-bold text-white">{item.title}</h2>
      <p className={`mt-4 text-lg font-semibold ${Number(ratingFromRegret(item.regret_rating)) >= 4 ? 'text-green-400' : 'text-amber-400'}`}>{item.regret_rating == null ? 'Check in when you’re ready' : Number(ratingFromRegret(item.regret_rating)) >= 4 ? 'Highly rated' : 'Rated purchase'}</p>
      <p className="mt-2 text-sm text-slate-400">Rating {ratingFromRegret(item.regret_rating) || '—'}/5 • {item.still_playing ? 'Still playing' : 'Not playing'}</p>
      {editing === item.id ? <div className="mt-5 space-y-4"><Select label="Rating" value={ratingFromRegret(form.regret_rating)} onChange={(event) => setForm((current) => ({ ...current, regret_rating: regretFromRating(event.target.value) ?? '' }))}><option value="">Not rated</option>{[1, 2, 3, 4, 5].map((rating) => <option key={rating} value={rating}>{rating} / 5</option>)}</Select><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.still_playing} onChange={(event) => setForm((current) => ({ ...current, still_playing: event.target.checked }))} />Still playing</label><div className="flex gap-3"><Button onClick={() => save(item)} disabled={saving}>Save check-in</Button><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div></div> : <Button className="mt-5" onClick={() => openEdit(item)} disabled={!item.expense_id}>Update check-in</Button>}
    </Card>)}</div> : <Card className="mt-8 p-6 text-sm text-slate-400">Purchases you record from your wishlist will appear here.</Card>}
  </div>
}
