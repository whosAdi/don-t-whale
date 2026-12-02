import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/axios'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import DataTable from '../../components/admin/DataTable'
import { pendingFirst } from './adminData'
import { useAuth } from '../../context/useAuth'
import { useToast } from '../../context/useToast'
import { ratingFromRegret } from '../../utils/rating'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

const dateText = (value) => value ? new Date(value).toLocaleDateString() : '—'
const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
const matches = (value, query) => String(value ?? '').toLowerCase().includes(query.toLowerCase())

function useAdminData(name, params = {}) {
  const { start = '', end = '' } = params
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    api.get(`/admin/${name}`, { params: { start, end } })
      .then((response) => { if (active) { setData(response.data.data); setError('') } })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || `Unable to load ${name}.`) })
    return () => { active = false }
  }, [name, start, end, revision])
  return { data, error, refresh: () => setRevision((value) => value + 1) }
}

function useAction(refresh) {
  const { showToast } = useToast()
  const [busy, setBusy] = useState(false)
  const run = async (request, success) => {
    setBusy(true)
    try { await request(); refresh(); showToast(success) ; return true }
    catch (error) { showToast(error.response?.data?.message || 'Action failed.', 'error'); return false }
    finally { setBusy(false) }
  }
  return { run, busy }
}

function Page({ title, description, lead, children }) {
  return <section className="admin-page">
    {lead}
    <header className="admin-page-heading"><h2>{title}</h2>{description && <p>{description}</p>}</header>
    <div className="admin-page-body">{children}</div>
  </section>
}

function State({ data, error, children }) {
  if (error) return <Card className="p-6 text-sm text-rose-300" role="alert">{error}</Card>
  if (!data) return <Card className="p-6"><Loader label="Loading…" /></Card>
  return children
}

const Table = DataTable

export function UsersPage() {
  const { data, error, refresh } = useAdminData('users')
  const { user: viewer } = useAuth()
  const { run, busy } = useAction(refresh)
  const [query, setQuery] = useState('')
  const [role, setRole] = useState('')
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState(null)
  const [nextRole, setNextRole] = useState('user')
  const [nextStatus, setNextStatus] = useState('active')
  const [suspensionHours, setSuspensionHours] = useState('24')
  const open = (user) => { setSelected(user); setNextRole(user.role); setNextStatus(user.status); setSuspensionHours(user.status === 'suspended' && user.suspended_until ? '' : '24') }
  const save = async () => {
    if (!window.confirm(`Apply account changes to ${selected.username}?`)) return
    const payload = viewer?.role === 'admin' ? { role: nextRole, status: nextStatus } : { status: nextStatus }
    if (nextStatus === 'suspended' && suspensionHours) payload.suspensionHours = Number(suspensionHours)
    if (await run(() => api.patch(`/admin/users/${selected.id}`, payload), 'User updated.')) setSelected(null)
  }
  const deleteAccount = async () => {
    if (!window.confirm(`Permanently delete ${selected.username}'s account and private finance data? Public posts, comments, and moderation records remain.`)) return
    if (await run(() => api.delete(`/admin/users/${encodeURIComponent(selected.id)}`), 'Account deleted.')) setSelected(null)
  }
  const users = useMemo(() => (data?.users || []).filter((user) =>
    (!role || user.role === role) && (!status || user.status === status) &&
    (matches(user.username, query) || matches(user.email, query))), [data, query, role, status])
  return <Page title="User management" description="Search and review accounts.">
    <div className="mb-6 grid gap-4 sm:grid-cols-3">
      <Input label="Search users" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name or email" />
      <Select label="Role" value={role} onChange={(event) => setRole(event.target.value)}><option value="">All roles</option><option value="user">Member</option><option value="moderator">Moderator</option><option value="admin">Admin</option></Select>
      <Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option>{[...new Set((data?.users || []).map((user) => user.status).filter(Boolean))].map((value) => <option key={value} value={value}>{value}</option>)}</Select>
    </div>
    <State data={data} error={error}><Table headers={['User', 'Role', 'Status', 'Actions']} rows={users.map((user) => ({ key: user.id, cells: [user.username, user.role, user.status, <button type="button" onClick={() => open(user)} className="text-teal-300 hover:underline">Manage</button>] }))} /></State>
    {selected && <Card className="mt-5 p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold text-white">{selected.username}</h2><p className="mt-2 text-sm text-slate-400">{selected.email}</p><p className="mt-2 text-xs text-slate-400">Joined {dateText(selected.created_at)} · {selected.preferred_platform || 'No preferred platform'}</p>{selected.bio && <p className="mt-3 text-sm text-slate-300">{selected.bio}</p>}</div><button type="button" onClick={() => setSelected(null)} className="text-sm text-teal-300">Close</button></div>{String(selected.id) === String(viewer?.id) ? <p className="mt-5 text-sm text-slate-400">Your own account is locked here.</p> : <div className="mt-5 grid gap-4 sm:grid-cols-2"><Select label="Role" value={nextRole} onChange={(event) => setNextRole(event.target.value)} disabled={viewer?.role !== 'admin'}><option value="user">Member</option><option value="moderator">Moderator</option><option value="admin">Admin</option></Select><Select label="Status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}><option value="active">Active</option><option value="suspended">Suspended</option>{viewer?.role === 'admin' && <option value="banned">Banned</option>}</Select>{nextStatus === 'suspended' && <Select label="Suspension duration" value={suspensionHours} onChange={(event) => setSuspensionHours(event.target.value)}>{selected.status === 'suspended' && <option value="">Keep current end time</option>}<option value="1">1 hour</option><option value="24">1 day</option><option value="168">7 days</option><option value="720">30 days</option></Select>}{selected.status === 'suspended' && selected.suspended_until && <p className="self-end text-sm text-slate-400">Current end: {new Date(selected.suspended_until.toDate ? selected.suspended_until.toDate() : selected.suspended_until).toLocaleString()}</p>}<Button onClick={save} disabled={busy || nextRole === selected.role && nextStatus === selected.status && !suspensionHours}>Save changes</Button>{viewer?.role === 'admin' && selected.role !== 'admin' && <Button variant="danger" onClick={deleteAccount} disabled={busy}>Delete account</Button>}</div>}</Card>}
  </Page>
}

export function ModerationPage() {
  const { data, error, refresh } = useAdminData('moderation')
  const { run, busy } = useAction(refresh)
  const [tab, setTab] = useState('posts')
  const [query, setQuery] = useState('')
  const items = (data?.[tab] || []).filter((item) => matches(item.title || item.body, query) || matches(item.author, query))
  const update = async (item, flag, value) => {
    const reason = flag === 'is_hidden' && value ? window.prompt('Reason for hiding this content:') : ''
    if (flag === 'is_hidden' && value && !reason?.trim()) return
    if (!window.confirm(`${value ? 'Apply' : 'Remove'} ${flag.replace('is_', '')} for ${tab.slice(0, -1)} #${item.id}?`)) return
    await run(() => api.patch(`/admin/moderation/${tab}/${item.id}`, { [flag]: value, reason }), 'Content updated.')
  }
  const deleteItem = async (item) => {
    const reason = window.prompt(`Reason for deleting ${tab.slice(0, -1)} #${item.id}:`)
    if (!reason?.trim() || !window.confirm(`Permanently delete ${tab.slice(0, -1)} #${item.id}?`)) return
    await run(() => api.delete(`/admin/moderation/${tab}/${item.id}`, { data: { reason } }), 'Content deleted.')
  }
  return <Page title="Review queue" description="Keep conversations helpful and safe." lead={<div className="admin-queue-summary">
      <div><strong>{data?.posts?.length ?? '—'}</strong><span>Posts</span></div>
      <div><strong>{data?.posts?.filter((item) => item.is_hidden).length ?? '—'}</strong><span>Hidden posts</span></div>
      <div><strong>{data?.comments?.length ?? '—'}</strong><span>Comments</span></div>
      <div><strong>{data?.comments?.filter((item) => item.is_hidden).length ?? '—'}</strong><span>Hidden comments</span></div>
    </div>}>
    <div className="mb-6 flex flex-wrap items-end gap-6">
      {['posts', 'comments'].map((name) => <button type="button" key={name} onClick={() => setTab(name)} className={`min-h-11 text-sm capitalize ${tab === name ? 'font-semibold text-teal-300' : 'text-slate-400'}`}>{name}</button>)}
      <div className="w-full max-w-sm"><Input label="Search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Title or author" /></div>
    </div>
    <State data={data} error={error}><Table headers={['Content', 'Author', 'Status', 'Posted', 'Actions']} rows={items.map((item) => ({ key: item.id, cells: [item.title || item.body?.slice(0, 80), item.author, item.is_hidden ? 'Hidden' : item.is_locked ? 'Locked' : 'Visible', dateText(item.created_at), <div className="flex flex-wrap gap-3">{tab === 'posts' && !item.is_hidden && <Link to={`/posts/${item.id}`} className="text-teal-300">Open</Link>}<button disabled={busy} onClick={() => update(item, 'is_hidden', !item.is_hidden)} className="text-teal-300">{item.is_hidden ? 'Unhide' : 'Hide'}</button>{tab === 'posts' && <><button disabled={busy} onClick={() => update(item, 'is_pinned', !item.is_pinned)} className="text-teal-300">{item.is_pinned ? 'Unpin' : 'Pin'}</button><button disabled={busy} onClick={() => update(item, 'is_locked', !item.is_locked)} className="text-teal-300">{item.is_locked ? 'Unlock' : 'Lock'}</button></>}<button disabled={busy} onClick={() => deleteItem(item)} className="text-rose-300">Delete</button></div>] }))} /></State>
  </Page>
}

export function ReportsPage() {
  const { data, error, refresh } = useAdminData('reports')
  const { user } = useAuth()
  const { run, busy } = useAction(refresh)
  const [status, setStatus] = useState('pending')
  const act = async (report, action) => {
    const note = window.prompt(`Internal note for ${action}:`)
    if (!note?.trim() || !window.confirm(`${action} report #${report.id}?`)) return
    await run(() => api.patch(`/admin/reports/${report.id}`, { action, note }), 'Report reviewed.')
  }
  const reports = pendingFirst((data?.reports || []).filter((report) => status === 'all' || report.status === status))
  return <Page title="Report queue" description="Review context and leave a clear record.">
    <div className="mb-6 flex flex-wrap gap-6">{['pending', 'resolved', 'dismissed', 'all'].map((value) => <button type="button" key={value} onClick={() => setStatus(value)} className={`min-h-11 text-sm capitalize ${status === value ? 'font-semibold text-teal-300' : 'text-slate-400'}`}>{value} {value === 'pending' ? (data?.reports || []).filter((report) => report.status === 'pending').length : ''}</button>)}</div>
    <State data={data} error={error}>{reports.length ? <div className="grid gap-5 lg:grid-cols-2">{reports.map((report) => <Card key={report.id} className="p-6"><p className="text-xs font-bold uppercase text-rose-400">Report #{report.id} • {report.status}</p><h2 className="mt-4 text-xl font-bold text-white">{report.reason || 'Reported content'}</h2><p className="mt-4 text-sm text-slate-400">{report.target_summary || `${report.target_type} #${report.target_id}`}</p><p className="mt-2 text-sm text-slate-400">Reported by {report.reporter_name} • Author {report.author_name || 'unknown'} • {dateText(report.created_at)}</p>{report.target_type === 'post' && <Link to={`/posts/${report.target_id}`} className="mt-4 inline-block text-sm text-teal-300">View thread</Link>}{report.status === 'pending' && <div className="mt-5 flex flex-wrap gap-3">{['dismiss', 'resolve', 'hide', 'warn', ...(user?.role === 'admin' ? ['ban'] : [])].map((action) => <Button key={action} variant={action === 'ban' ? 'danger' : 'secondary'} disabled={busy || !report.author_id && ['warn', 'ban'].includes(action)} onClick={() => act(report, action)}>{action}</Button>)}</div>}</Card>)}</div> : <Card className="p-6 text-sm text-slate-400">No {status === 'all' ? '' : status} reports found.</Card>}</State>
  </Page>
}

export function EvaluationsPage() {
  const { data, error, refresh } = useAdminData('evaluations')
  const { run, busy } = useAction(refresh)
  const [selected, setSelected] = useState(null)
  const [votes, setVotes] = useState([])
  const openVotes = async (item) => { setSelected(item); try { const response = await api.get(`/admin/evaluations/${item.id}/votes`); setVotes(response.data.data.votes) } catch { setVotes([]) } }
  const removeVote = async (vote) => {
    const reason = window.prompt('Why is this vote being removed?')
    if (!reason?.trim() || !window.confirm(`Remove ${vote.username}'s vote?`)) return
    const removed = await run(() => api.delete(`/admin/evaluations/${selected.id}/votes/${vote.id}`, { data: { reason } }), 'Vote removed.')
    if (removed) setVotes((current) => current.filter((entry) => entry.id !== vote.id))
  }
  const [query, setQuery] = useState('')
  const rows = (data?.evaluations || []).filter((item) => matches(item.item, query) || matches(item.title, query))
  return <Page title="Evaluation oversight" description="Review vote integrity without changing genuine opinions.">
    <div className="mb-6 max-w-sm"><Input label="Search evaluations" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Game or item" /></div>
    <State data={data} error={error}><Table headers={['Item', 'Buy', 'Wait', 'Save', 'Status', 'Actions']} rows={rows.map((item) => ({ key: item.id, cells: [item.item || item.title, item.buy, item.wait, item.save, item.is_hidden ? 'Hidden' : 'Active', <div className="flex gap-3">{!item.is_hidden && <Link to={`/posts/${item.id}`} className="text-teal-300">Open</Link>}<button onClick={() => openVotes(item)} className="text-teal-300">Votes</button></div>] }))} /></State>
    {selected && <Card className="mt-5 p-5"><div className="flex justify-between gap-4"><h2 className="font-bold">Votes for {selected.title}</h2><button onClick={() => setSelected(null)} className="text-teal-300">Close</button></div><div className="mt-4 space-y-3">{votes.map((vote) => <div key={vote.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-700 pt-3 text-sm"><span>{vote.username} • {vote.verdict} • {vote.reason || 'No reason'}</span><button disabled={busy} onClick={() => removeVote(vote)} className="text-rose-300">Remove spam vote</button></div>)}{!votes.length && <p className="text-sm text-slate-400">No votes found.</p>}</div></Card>}
  </Page>
}

export function CatalogPage() {
  const { data, error, refresh } = useAdminData('catalog')
  const { user } = useAuth()
  const { run, busy } = useAction(refresh)
  const [tab, setTab] = useState('games')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState({})
  const [imageFile, setImageFile] = useState(null)
  const fields = { games: ['title', 'genre', 'image_url', 'description'], items: ['game_id', 'name', 'type', 'price', 'image_url'], categories: ['name', 'type'], platforms: ['name'] }
  const start = (item) => { setEditing(item || 'new'); setImageFile(null); setForm(item ? Object.fromEntries(fields[tab].map((field) => [field, item[field] ?? ''])) : {}) }
  const save = async () => {
    const payload = Object.fromEntries(fields[tab].filter((field) => form[field] !== undefined && form[field] !== '').map((field) => [field, form[field]]))
    if (!window.confirm(`${editing === 'new' ? 'Create' : 'Update'} ${tab.slice(0, -1)}?`)) return
    const ok = await run(async () => {
      if (imageFile) {
        const response = await api.post('/admin/catalog/image', imageFile)
        payload.image_url = response.data.data.image_url
      }
      return editing === 'new' ? api.post(`/admin/catalog/${tab}`, payload) : api.patch(`/admin/catalog/${tab}/${editing.id}`, payload)
    }, 'Catalog updated.')
    if (ok) { setEditing(null); setImageFile(null) }
  }
  const remove = async (item) => {
    if (!window.confirm(`Delete ${item.title || item.name}? Entries in use cannot be deleted.`)) return
    await run(() => api.delete(`/admin/catalog/${tab}/${item.id}`), 'Catalog entry deleted.')
  }
  const rows = data?.[tab] || []
  return <Page title="Catalog" description="Games, items, categories, and platforms used across the app.">
    <div className="mb-6 flex flex-wrap items-center gap-6">{['games', 'items', 'categories', 'platforms'].map((value) => <button type="button" key={value} onClick={() => { setTab(value); setEditing(null) }} className={`min-h-11 text-sm capitalize ${tab === value ? 'font-semibold text-teal-300' : 'text-slate-400'}`}>{value}</button>)}{user?.role === 'admin' && <Button onClick={() => start(null)}>Add {tab.slice(0, -1)}</Button>}</div>
    <State data={data} error={error}><Table headers={['Name', 'Type', 'Reference', 'Actions']} rows={rows.map((item) => ({ key: item.id, cells: [item.title || item.name, item.type || '—', item.game_id ? `Game #${item.game_id}` : '—', user?.role === 'admin' ? <div className="flex gap-3"><button onClick={() => start(item)} className="text-teal-300">Edit</button><button onClick={() => remove(item)} className="text-rose-300">Delete</button></div> : '—'] }))} /></State>
    {editing && <Card className="mt-5 p-5"><h2 className="text-lg font-bold">{editing === 'new' ? 'Add' : 'Edit'} {tab.slice(0, -1)}</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{fields[tab].map((field) => field === 'type' ? <Select key={field} label="Type" value={form.type || ''} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}><option value="">Select type</option>{(tab === 'items' ? ['cosmetic', 'dlc', 'battle_pass', 'currency', 'other'] : ['post', 'item']).map((value) => <option key={value} value={value}>{value}</option>)}</Select> : field === 'game_id' ? <Select key={field} label="Game" value={form.game_id || ''} onChange={(event) => setForm((current) => ({ ...current, game_id: Number(event.target.value) }))}><option value="">Select game</option>{(data?.games || []).map((game) => <option key={game.id} value={game.id}>{game.title}</option>)}</Select> : field === 'image_url' ? <div key={field} className="space-y-3"><Input label="External image URL" value={String(form.image_url || '').startsWith('data:') ? '' : form.image_url || ''} onChange={(event) => setForm((current) => ({ ...current, image_url: event.target.value }))} /><label className="block text-sm text-slate-300">Upload image<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] || null)} className="mt-2 block w-full text-sm" /></label><p className="text-xs text-slate-400">PNG, JPEG, GIF, or WebP, up to 400 KiB.</p>{(imageFile || form.image_url) && <p className="text-xs text-teal-300">{imageFile ? imageFile.name : 'Current image saved'}</p>}</div> : <Input key={field} label={field.replaceAll('_', ' ')} type={field === 'price' ? 'number' : 'text'} value={form[field] ?? ''} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} />)}</div><div className="mt-5 flex gap-3"><Button onClick={save} disabled={busy}>Save</Button><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div></Card>}
  </Page>
}

export function SignalsPage() {
  const { data, error } = useAdminData('signals')
  const [tab, setTab] = useState('wishlists')
  const signals = data?.mostWishlisted || []
  return <Page title="Wishlist & purchase overview" description="Read-only signals from players’ saved and purchased items.">
    <State data={data} error={error}>{data && <>
      <div className="mb-5 grid gap-5 sm:grid-cols-2"><Card className="p-5"><h2 className="text-lg font-bold">Most wishlisted game</h2><p className="mt-4 text-sm text-teal-300">{signals[0] ? `${signals[0].game} · ${signals[0].wishlists} wishlists` : 'No wishlists yet'}</p></Card><Card className="p-5"><h2 className="text-lg font-bold">Purchases recorded</h2><p className="mt-4 text-sm text-slate-400">{data.purchases.length} total</p></Card></div>
      <h3 className="mb-3 text-lg font-bold">Most wishlisted games</h3>
      <Table headers={['Game', 'Wishlists', 'Purchases', 'Avg rating']} rows={signals.map((item, index) => ({ key: index, cells: [item.game, item.wishlists, item.purchases, item.average_regret == null ? '—' : `${ratingFromRegret(item.average_regret).toFixed(1)} / 5`] }))} />
      <div className="mb-4 mt-8 flex gap-5">{['wishlists', 'purchases'].map((name) => <button key={name} type="button" onClick={() => setTab(name)} className={tab === name ? 'font-semibold text-teal-300' : 'text-slate-400'}>{name === 'wishlists' ? 'All wishlists' : 'All purchases'}</button>)}</div>
      {tab === 'wishlists' ? <Table headers={['Member', 'Game', 'Item', 'Target price', 'Status']} rows={data.wishlists.map((item) => ({ key: item.id, cells: [item.username, item.game, item.title, item.target_price == null ? '—' : money(item.target_price), item.status] }))} /> :
        <Table headers={['Member', 'Purchase', 'Game', 'Amount', 'Mood', 'Purchased']} rows={data.purchases.map((item) => ({ key: item.id, cells: [item.username, item.title, item.game, item.amount == null ? '—' : money(item.amount), item.mood || '—', dateText(item.purchased_at)] }))} />}
    </>}</State>
  </Page>
}

export function AnalyticsPage() {
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const { data: loaded, error } = useAdminData('analytics', { start, end })
  const data = loaded?.start === start && loaded?.end === end ? loaded : null
  const exportCsv = () => {
    if (!data) return
    const rows = [['section', 'label', 'value'],
      ...data.byMonth.map((row) => ['spending_month', row.month, row.amount]),
      ...data.byGame.map((row) => ['spending_game', row.name, row.amount]),
      ...data.byCategory.map((row) => ['spending_category', row.name, row.amount]),
      ...data.growth.map((row) => ['new_users', row.month, row.total]),
      ...data.games.map((row) => ['discussed_game', row.title, row.posts]),
      ['tracked_spending', 'total', data.spending]]
    const csv = rows.map((row) => row.map((value) => { const text = String(value ?? ''); const safe = /^[=+@-]/.test(text) ? `'${text}` : text; return `"${safe.replaceAll('"', '""')}"` }).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `platform-analytics-${start || 'all'}-${end || 'all'}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  }
  return <Page title="Platform analytics" description="Trends across participation and tracked spending.">
    <div className="mb-5 flex flex-wrap items-end gap-4"><label className="text-sm text-slate-300">From<input type="date" value={start} max={end || undefined} onChange={(event) => setStart(event.target.value)} className="ml-2 min-h-10 rounded-lg border border-slate-700 bg-slate-900 px-2 text-white" /></label><label className="text-sm text-slate-300">To<input type="date" value={end} min={start || undefined} onChange={(event) => setEnd(event.target.value)} className="ml-2 min-h-10 rounded-lg border border-slate-700 bg-slate-900 px-2 text-white" /></label><Button variant="secondary" onClick={exportCsv} disabled={!data || Boolean(error)}>Export CSV</Button></div>
    <State data={data} error={error}>{data && <>
      <div className="mb-5 grid gap-5 lg:grid-cols-2"><Card className="p-6"><p className="text-sm text-slate-400">Tracked spending in range</p><p className="mt-3 text-3xl font-bold">{money(data.spending)}</p></Card><Card className="p-6"><p className="text-sm text-slate-400">New users in range</p><p className="mt-3 text-3xl font-bold">{data.growth.reduce((total, row) => total + row.total, 0)}</p></Card></div>
      <div className="grid gap-5 lg:grid-cols-2"><AnalyticsChart title="Spending by month" rows={data.byMonth} label="month" value="amount" /><AnalyticsChart title="Spending by game" rows={data.byGame.slice(0, 8)} label="name" value="amount" /><AnalyticsChart title="Spending by category" rows={data.byCategory} label="name" value="amount" /><AnalyticsChart title="New users by month" rows={data.growth} label="month" value="total" /></div>
      <h3 className="mb-3 mt-7 text-lg font-bold">Most discussed games</h3><Table headers={['Game', 'Posts']} rows={data.games.map((game) => ({ key: game.title, cells: [game.title, game.posts] }))} />
    </>}</State>
  </Page>
}

function AnalyticsChart({ title, rows, label, value }) {
  return <Card className="p-6"><h3 className="text-lg font-bold">{title}</h3>{rows.length ? <div className="mt-4 h-56" role="img" aria-label={title}><ResponsiveContainer width="100%" height="100%"><BarChart data={rows}><CartesianGrid stroke="#334155" vertical={false} /><XAxis dataKey={label} tick={{ fill: '#94a3b8', fontSize: 11 }} /><YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} width={45} /><Tooltip /><Bar dataKey={value} fill="#2dd4bf" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div> : <p className="mt-5 text-sm text-slate-400">No data in this date range.</p>}</Card>
}

export function AuditPage() {
  const { data, error } = useAdminData('audit')
  const [admin, setAdmin] = useState('')
  const [action, setAction] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const records = data?.entries || []
  const admins = [...new Map(records.map((entry) => [String(entry.admin_id), entry.admin_name || String(entry.admin_id)])).entries()].sort((a, b) => a[1].localeCompare(b[1]))
  const actions = [...new Set(records.map((entry) => entry.action))].sort()
  const entries = records.filter((entry) => (!admin || String(entry.admin_id) === admin) &&
    (!action || entry.action === action) && (!start || String(entry.created_at).slice(0, 10) >= start) &&
    (!end || String(entry.created_at).slice(0, 10) <= end))
  return <Page title="Audit log" description="Every consequential admin action has a trace.">
    <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Select label="Admin" value={admin} onChange={(event) => setAdmin(event.target.value)}><option value="">All admins</option>{admins.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</Select><Select label="Action" value={action} onChange={(event) => setAction(event.target.value)}><option value="">All actions</option>{actions.map((name) => <option key={name} value={name}>{name}</option>)}</Select><label className="text-sm text-slate-300">From<input type="date" value={start} max={end || undefined} onChange={(event) => setStart(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 text-white" /></label><label className="text-sm text-slate-300">To<input type="date" value={end} min={start || undefined} onChange={(event) => setEnd(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 text-white" /></label></div>
    <State data={data} error={error}><Table headers={['When', 'Admin', 'Action', 'Target', 'Details']} rows={entries.map((entry) => ({ key: entry.id, cells: [dateText(entry.created_at), entry.admin_name || entry.admin_id, entry.action, `${entry.target_type || '—'} ${entry.target_id || ''}`, entry.details ? JSON.stringify(entry.details) : '—'] }))} /></State>
  </Page>
}
