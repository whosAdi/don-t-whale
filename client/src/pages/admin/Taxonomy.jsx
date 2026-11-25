import { useEffect, useState } from 'react'
import api from '../../api/axios'
import { useAuth } from '../../context/useAuth'
import { useToast } from '../../context/useToast'

function TaxonomyPanel({ title, kind, entries, unit, canEdit, onEdit }) {
  return <section className="taxonomy-panel" aria-label={title}>
    <h3>{title}</h3>
    <div className="taxonomy-entries">
      {entries.length ? entries.map((item) => <div className="taxonomy-entry" key={item.id}>
        <div><strong>{item.name}</strong><span>{item.count} {item.count === 1 ? unit : `${unit}s`}</span></div>
        {canEdit && <button type="button" onClick={() => onEdit(kind, item)}>Edit<span className="sr-only"> {item.name}</span></button>}
      </div>) : <p className="taxonomy-empty">No {title.toLowerCase()} yet.</p>}
    </div>
    {canEdit && <button type="button" className="taxonomy-add" onClick={() => onEdit(kind, null)}>+&nbsp; Add {kind === 'categories' ? 'category' : 'platform'}</button>}
  </section>
}

export default function Taxonomy() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const [editing, setEditing] = useState(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    api.get('/admin/taxonomy').then((response) => {
      if (active) { setData(response.data.data); setError('') }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || 'Unable to load categories and platforms.')
    })
    return () => { active = false }
  }, [revision])

  const openEditor = (kind, item) => {
    setEditing({ kind, item })
    setName(item?.name || '')
  }

  const save = async (event) => {
    event.preventDefault()
    const value = name.trim()
    if (!value || !editing) return
    setBusy(true)
    const { kind, item } = editing
    const body = kind === 'categories' ? { name: value, type: 'post' } : { name: value }
    try {
      if (item) await api.patch(`/admin/catalog/${kind}/${item.id}`, body)
      else await api.post(`/admin/catalog/${kind}`, body)
      setEditing(null)
      setRevision((current) => current + 1)
      showToast(`${kind === 'categories' ? 'Category' : 'Platform'} saved.`)
    } catch (requestError) {
      showToast(requestError.response?.data?.message || 'Unable to save.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return <div className="admin-taxonomy">
    <h2>Categories and platforms</h2>
    {error ? <div className="taxonomy-message" role="alert">{error} <button type="button" onClick={() => setRevision((current) => current + 1)}>Try again</button></div>
      : !data ? <div className="taxonomy-message" role="status">Loading categories and platforms…</div>
        : <div className="taxonomy-panels">
          <TaxonomyPanel title="Post categories" kind="categories" entries={data.categories} unit="post" canEdit={user?.role === 'admin'} onEdit={openEditor} />
          <TaxonomyPanel title="Platforms" kind="platforms" entries={data.platforms} unit="expense" canEdit={user?.role === 'admin'} onEdit={openEditor} />
        </div>}
    <p className="taxonomy-note">Games can appear on several platforms. Each game can have multiple purchasable items; evaluations link to a specific item and price.</p>
    {editing && <div className="taxonomy-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null) }} onKeyDown={(event) => { if (event.key === 'Escape') setEditing(null) }}>
      <section className="taxonomy-dialog" role="dialog" aria-modal="true" aria-labelledby="taxonomy-dialog-title">
        <h2 id="taxonomy-dialog-title">{editing.item ? 'Edit' : 'Add'} {editing.kind === 'categories' ? 'post category' : 'platform'}</h2>
        <form onSubmit={save}>
          <label htmlFor="taxonomy-name">Name</label>
          <input id="taxonomy-name" autoFocus required maxLength={50} value={name} onChange={(event) => setName(event.target.value)} />
          <div className="taxonomy-dialog-actions"><button type="button" onClick={() => setEditing(null)}>Cancel</button><button type="submit" disabled={busy || !name.trim()}>{busy ? 'Saving…' : 'Save'}</button></div>
        </form>
      </section>
    </div>}
  </div>
}
