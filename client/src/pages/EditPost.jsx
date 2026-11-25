import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../api/axios'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import Input from '../components/ui/Input'
import Loader from '../components/ui/Loader'
import Select from '../components/ui/Select'
import { useAuth } from '../context/useAuth'

export default function EditPost() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [post, setPost] = useState(null)
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState({ title: '', category_id: '', body: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    Promise.all([api.get(`/posts/${id}`), api.get('/posts/meta')])
      .then(([postResponse, metaResponse]) => { if (active) {
        const loaded = postResponse.data.data.post
        setPost(loaded)
        setCategories(metaResponse.data.data.categories)
        setForm({ title: loaded.title, category_id: loaded.category_id == null ? '' : String(loaded.category_id), body: loaded.body })
      } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || 'Unable to load post.') })
    return () => { active = false }
  }, [id])
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  const save = async (event) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try { await api.patch(`/posts/${id}`, { title: form.title.trim(), body: form.body.trim(), category_id: form.category_id ? Number(form.category_id) : null }); navigate(`/posts/${id}`) }
    catch (requestError) { setError(requestError.response?.data?.message || 'Unable to save post.') }
    finally { setBusy(false) }
  }
  return <div className="product-page mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
    <h1 className="text-[32px] font-bold text-white sm:text-[40px]">Edit your post</h1>
    {error && <Card className="mt-6 p-5 text-rose-300" role="alert">{error}</Card>}
    {!post && !error ? <Card className="mt-6 p-6"><Loader label="Loading post…" /></Card> : post && String(post.user_id) !== String(user?.id) ? <Card className="mt-6 p-6"><p>You can only edit your own posts.</p><Link to={`/posts/${id}`} className="mt-4 inline-block text-teal-300">Back to post</Link></Card> : post && <Card className="mt-6 max-w-3xl p-6"><form onSubmit={save} className="space-y-5">
      <Input label="Title" name="title" value={form.title} onChange={update} minLength={3} maxLength={200} required />
      <Select label="Category" name="category_id" value={form.category_id} onChange={update}><option value="">No category</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</Select>
      <div><label htmlFor="edit-post-body" className="block text-sm font-semibold">Post body</label><textarea id="edit-post-body" name="body" value={form.body} onChange={update} rows={5} maxLength={10000} required className="mt-2 w-full rounded-xl border border-[#1e293b] bg-[#0f172a] p-4 text-sm text-slate-100" /></div>
      <Button type="submit" disabled={busy} className="min-h-[72px]">{busy ? 'Saving…' : 'Save changes'}</Button>
    </form></Card>}
  </div>
}
