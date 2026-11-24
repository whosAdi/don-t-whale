import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import Select from '../components/ui/Select'

export default function NewPost({ evaluation = false }) {
  const navigate = useNavigate()
  const [meta, setMeta] = useState({ categories: [], games: [] })
  const [form, setForm] = useState({ title: '', category_id: '', game_name: '', price: '', body: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api.get('/posts/meta').then((response) => { if (active) setMeta(response.data.data) }).catch(() => {})
    return () => { active = false }
  }, [])
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    const selectedGame = meta.games.find((game) => game.title.toLowerCase() === form.game_name.trim().toLowerCase())
    const payload = {
      type: evaluation ? 'evaluation' : 'discussion',
      title: form.title.trim(), body: form.body.trim(),
      ...(form.category_id ? { category_id: Number(form.category_id) } : {}),
      ...(selectedGame ? { game_id: selectedGame.id } : form.game_name.trim() ? { custom_game_title: form.game_name.trim() } : {}),
      ...(evaluation ? { price: Number(form.price) } : {}),
    }
    try { const response = await api.post('/posts', payload); navigate(`/posts/${response.data.data.post.id}`) }
    catch (requestError) { setError(requestError.response?.data?.message || 'Unable to publish post.') }
    finally { setBusy(false) }
  }
  return <div className="mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">{evaluation ? 'Ask before you buy.' : 'Share a thought.'}</h1>
    <p className="mt-3 text-slate-400">{evaluation ? 'Let players weigh in before the checkout screen.' : 'Ask a question or pass along advice that helped you.'}</p>
    <div className="mt-8 grid items-center gap-8 lg:grid-cols-[1.6fr_0.9fr]">
      <Card className="p-6">
        {error && <p role="alert" className="mb-4 text-sm text-rose-300">{error}</p>}
        <form onSubmit={submit} className="space-y-4">
          <Input label="Title" name="title" value={form.title} onChange={update} minLength={3} maxLength={200} placeholder="What’s on your mind?" required />
          <Select label="Category" name="category_id" value={form.category_id} onChange={update}><option value="">Choose a category</option>{meta.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</Select>
          <div><Input label={evaluation ? 'Game or item' : 'Game (optional)'} name="game_name" value={form.game_name} onChange={update} list="new-post-games" maxLength={150} placeholder="Choose a game" required={evaluation} /><datalist id="new-post-games">{meta.games.map((game) => <option key={game.id} value={game.title} />)}</datalist></div>
          {evaluation && <Input label="Price" name="price" type="number" min="0" step="0.01" value={form.price} onChange={update} required />}
          <div><label htmlFor="new-post-body" className="block text-sm font-semibold">Your post</label><textarea id="new-post-body" name="body" value={form.body} onChange={update} maxLength={10000} rows={5} required placeholder="Write your post here…" className="mt-2 w-full rounded-xl border border-[#1e293b] bg-[#0f172a] p-4 text-sm text-slate-100" /></div>
          <Button type="submit" disabled={busy} className="min-h-[72px]">{busy ? 'Publishing…' : evaluation ? 'Publish evaluation' : 'Publish post'}</Button>
        </form>
      </Card>
      <Card className="p-6"><h2 className="text-xl font-bold">Keep it helpful</h2><p className="mt-4 text-sm text-slate-400">A little context helps other players give better advice.</p><p className="mt-4 text-sm text-teal-300">Be kind. No shaming.</p></Card>
    </div>
  </div>
}
