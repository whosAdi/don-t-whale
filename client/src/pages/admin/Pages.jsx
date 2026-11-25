import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../api/axios'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import Loader from '../../components/ui/Loader'
import Button from '../../components/ui/Button'
import { useAuth } from '../../context/useAuth'
import { useToast } from '../../context/useToast'

const dateText = (value) => value ? new Date(value).toLocaleDateString() : '—'
const money = (value) => `₱ ${new Intl.NumberFormat('en-PH', { maximumFractionDigits: 0 }).format(Number(value) || 0)}`
const matches = (value, query) => String(value ?? '').toLowerCase().includes(query.toLowerCase())

function useAdminData(name) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    api.get(`/admin/${name}`)
      .then((response) => { if (active) setData(response.data.data) })
      .catch((requestError) => { if (active) setError(requestError.response?.data?.message || `Unable to load ${name}.`) })
    return () => { active = false }
  }, [name, revision])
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

function Table({ headers, rows, empty = 'No records found.' }) {
  return <Card className="admin-table overflow-x-auto p-5">
    {rows.length ? <table className="w-full min-w-[560px] text-left text-sm">
      <thead><tr>{headers.map((header) => <th key={header} className="pb-4 pr-5 text-[11px] font-bold uppercase text-slate-400">{header}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={row.key ?? index} className="border-t border-[#1e293b]">{row.cells.map((cell, cellIndex) => <td key={cellIndex} className="py-3 pr-5 align-top text-slate-200">{cell}</td>)}</tr>)}</tbody>
    </table> : <p className="text-sm text-slate-400">{empty}</p>}
  </Card>
}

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
  const open = (user) => { setSelected(user); setNextRole(user.role); setNextStatus(user.status) }
  const save = async () => {
    if (!window.confirm(`Apply account changes to ${selected.username}?`)) return
    const payload = viewer?.role === 'admin' ? { role: nextRole, status: nextStatus } : { status: nextStatus }
    if (await run(() => api.patch(`/admin/users/${selected.id}`, payload), 'User updated.')) setSelected(null)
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
    {selected && <Card className="mt-5 p-5"><div className="flex items-start justify-between gap-4"><div><h2 className="text-lg font-bold text-white">{selected.username}</h2><p className="mt-2 text-sm text-slate-400">{selected.email}</p></div><button type="button" onClick={() => setSelected(null)} className="text-sm text-teal-300">Close</button></div>{String(selected.id) === String(viewer?.id) ? <p className="mt-5 text-sm text-slate-400">Your own account is locked here.</p> : <div className="mt-5 grid gap-4 sm:grid-cols-2"><Select label="Role" value={nextRole} onChange={(event) => setNextRole(event.target.value)} disabled={viewer?.role !== 'admin'}><option value="user">Member</option><option value="moderator">Moderator</option><option value="admin">Admin</option></Select><Select label="Status" value={nextStatus} onChange={(event) => setNextStatus(event.target.value)}><option value="active">Active</option><option value="suspended">Suspended</option>{viewer?.role === 'admin' && <option value="banned">Banned</option>}</Select><Button onClick={save} disabled={busy || nextRole === selected.role && nextStatus === selected.status}>Save changes</Button></div>}</Card>}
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
    <State data={data} error={error}><Table headers={['Content', 'Author', 'Status', 'Posted', 'Actions']} rows={items.map((item) => ({ key: item.id, cells: [item.title || item.body?.slice(0, 80), item.author, item.is_hidden ? 'Hidden' : item.is_locked ? 'Locked' : 'Visible', dateText(item.created_at), <div className="flex flex-wrap gap-3">{tab === 'posts' && !item.is_hidden && <Link to={`/posts/${item.id}`} className="text-teal-300">Open</Link>}<button disabled={busy} onClick={() => update(item, 'is_hidden', !item.is_hidden)} className="text-teal-300">{item.is_hidden ? 'Unhide' : 'Hide'}</button>{tab === 'posts' && <><button disabled={busy} onClick={() => update(item, 'is_pinned', !item.is_pinned)} className="text-teal-300">{item.is_pinned ? 'Unpin' : 'Pin'}</button><button disabled={busy} onClick={() => update(item, 'is_locked', !item.is_locked)} className="text-teal-300">{item.is_locked ? 'Unlock' : 'Lock'}</button></>}</div>] }))} /></State>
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
  const reports = (data?.reports || []).filter((report) => status === 'all' || report.status === status)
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
  const fields = { games: ['title', 'genre', 'image_url', 'description'], items: ['game_id', 'name', 'type', 'price', 'image_url'], categories: ['name', 'type'], platforms: ['name'] }
  const start = (item) => { setEditing(item || 'new'); setForm(item ? Object.fromEntries(fields[tab].map((field) => [field, item[field] ?? ''])) : {}) }
  const save = async () => {
    const payload = Object.fromEntries(fields[tab].filter((field) => form[field] !== undefined && form[field] !== '').map((field) => [field, form[field]]))
    if (!window.confirm(`${editing === 'new' ? 'Create' : 'Update'} ${tab.slice(0, -1)}?`)) return
    const ok = await run(() => editing === 'new' ? api.post(`/admin/catalog/${tab}`, payload) : api.patch(`/admin/catalog/${tab}/${editing.id}`, payload), 'Catalog updated.')
    if (ok) setEditing(null)
  }
  const remove = async (item) => {
    if (!window.confirm(`Delete ${item.title || item.name}? Entries in use cannot be deleted.`)) return
    await run(() => api.delete(`/admin/catalog/${tab}/${item.id}`), 'Catalog entry deleted.')
  }
  const rows = data?.[tab] || []
  return <Page title="Catalog" description="Games, items, categories, and platforms used across the app.">
    <div className="mb-6 flex flex-wrap items-center gap-6">{['games', 'items', 'categories', 'platforms'].map((value) => <button type="button" key={value} onClick={() => { setTab(value); setEditing(null) }} className={`min-h-11 text-sm capitalize ${tab === value ? 'font-semibold text-teal-300' : 'text-slate-400'}`}>{value}</button>)}{user?.role === 'admin' && <Button onClick={() => start(null)}>Add {tab.slice(0, -1)}</Button>}</div>
    <State data={data} error={error}><Table headers={['Name', 'Type', 'Reference', 'Actions']} rows={rows.map((item) => ({ key: item.id, cells: [item.title || item.name, item.type || '—', item.game_id ? `Game #${item.game_id}` : '—', user?.role === 'admin' ? <div className="flex gap-3"><button onClick={() => start(item)} className="text-teal-300">Edit</button><button onClick={() => remove(item)} className="text-rose-300">Delete</button></div> : '—'] }))} /></State>
    {editing && <Card className="mt-5 p-5"><h2 className="text-lg font-bold">{editing === 'new' ? 'Add' : 'Edit'} {tab.slice(0, -1)}</h2><div className="mt-4 grid gap-4 sm:grid-cols-2">{fields[tab].map((field) => field === 'type' ? <Select key={field} label="Type" value={form.type || ''} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value }))}><option value="">Select type</option>{(tab === 'items' ? ['cosmetic', 'dlc', 'battle_pass', 'currency', 'other'] : ['post', 'item']).map((value) => <option key={value} value={value}>{value}</option>)}</Select> : field === 'game_id' ? <Select key={field} label="Game" value={form.game_id || ''} onChange={(event) => setForm((current) => ({ ...current, game_id: Number(event.target.value) }))}><option value="">Select game</option>{(data?.games || []).map((game) => <option key={game.id} value={game.id}>{game.title}</option>)}</Select> : <Input key={field} label={field.replaceAll('_', ' ')} type={field === 'price' ? 'number' : 'text'} value={form[field] ?? ''} onChange={(event) => setForm((current) => ({ ...current, [field]: event.target.value }))} />)}</div><div className="mt-5 flex gap-3"><Button onClick={save} disabled={busy}>Save</Button><Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button></div></Card>}
  </Page>
}

export function SignalsPage() {
  const { data, error } = useAdminData('signals')
  const signals = data?.signals || []
  return <Page title="Wishlist & purchase overview" description="Read-only signals from players’ saved and purchased items.">
    <State data={data} error={error}><>
      {signals[0] && <div className="mb-5 grid gap-5 sm:grid-cols-2"><Card className="p-5"><h2 className="text-lg font-bold">{signals[0].game}</h2><p className="mt-4 text-sm text-teal-300">{signals[0].wishlists} wishlists</p></Card><Card className="p-5"><h2 className="text-lg font-bold">Purchases recorded</h2><p className="mt-4 text-sm text-slate-400">{signals.reduce((sum, item) => sum + Number(item.purchases), 0)} total</p></Card></div>}
      <Table headers={['Game', 'Wishlists', 'Purchases', 'Avg regret']} rows={signals.map((item, index) => ({ key: index, cells: [item.game, item.wishlists, item.purchases, item.average_regret == null ? '—' : `${Number(item.average_regret).toFixed(1)} / 5`] }))} />
    </></State>
  </Page>
}

export function AnalyticsPage() {
  const { data, error } = useAdminData('analytics')
  const max = Math.max(1, ...(data?.growth || []).map((row) => Number(row.total)))
  const exportCsv = () => {
    if (!data) return
    const rows = [['section', 'label', 'value'], ...(data.growth || []).map((row) => ['new_users', row.month, row.total]), ...(data.games || []).map((row) => ['discussed_game', row.title, row.posts]), ['tracked_spending', 'total', data.spending]]
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'platform-analytics.csv'
    link.click()
    URL.revokeObjectURL(url)
  }
  return <Page title="Platform analytics" description="Trends across participation and tracked spending.">
    <State data={data} error={error}><><Button className="mb-5" variant="secondary" onClick={exportCsv}>Export CSV</Button>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6"><h2 className="text-lg font-bold">New users by month</h2><div className="mt-6 flex h-28 items-end gap-3">{(data.growth || []).map((row) => <div key={row.month} className="flex min-w-0 flex-1 flex-col items-center gap-2"><div className="w-full max-w-8 bg-teal-400" style={{ height: `${Math.max(4, Number(row.total) / max * 80)}px` }} title={`${row.total} users`} /><span className="truncate text-[10px] text-slate-400">{row.month?.slice(5)}</span></div>)}</div></Card>
        <Card className="p-6"><h2 className="text-lg font-bold">Most discussed games</h2><div className="mt-4 space-y-3">{(data.games || []).slice(0, 5).map((game) => <div key={game.title} className="flex justify-between gap-4 text-sm"><span>{game.title}</span><span className="text-slate-400">{game.posts}</span></div>)}</div></Card>
      </div>
      <Card className="mt-5 p-6"><p className="text-sm text-slate-400">Total tracked spending</p><p className="mt-3 text-3xl font-bold">{money(data.spending)}</p></Card>
    </></State>
  </Page>
}

export function AuditPage() {
  const { data, error } = useAdminData('audit')
  const [query, setQuery] = useState('')
  const entries = (data?.entries || []).filter((entry) => matches(entry.admin_name, query) || matches(entry.action, query) || matches(entry.target_type, query))
  return <Page title="Audit log" description="Every consequential admin action has a trace.">
    <div className="mb-6 max-w-sm"><Input label="Search admin or action" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="All actions" /></div>
    <State data={data} error={error}><Table headers={['When', 'Admin', 'Action', 'Target', 'Details']} rows={entries.map((entry) => ({ key: entry.id, cells: [dateText(entry.created_at), entry.admin_name || entry.admin_id, entry.action, `${entry.target_type || '—'} ${entry.target_id || ''}`, entry.details || '—'] }))} /></State>
  </Page>
}
