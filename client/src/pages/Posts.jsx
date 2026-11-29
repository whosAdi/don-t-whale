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
import Pagination from '../components/ui/Pagination'
import Select from '../components/ui/Select'
import Avatar from '../components/ui/Avatar'
import CommentThread from '../components/posts/CommentThread'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/useToast'

const postTypes = [
  ['discussion', 'Discussion'],
  ['evaluation', 'Evaluation'],
]

const typeLabel = (type) =>
  postTypes.find(([value]) => value === type)?.[1] || type

const emptyForm = () => ({
  title: '',
  type: 'discussion',
  category_id: '',
  game_name: '',
  item_name: '',
  price: '',
  body: '',
})

const filtersToParams = (filters) =>
  Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== ''),
  )

const timeAgo = (value) => {
  const date = new Date(String(value).replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) return ''
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date)
}

const glassField =
  'w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-sm text-slate-100 backdrop-blur-md transition-colors duration-200 placeholder:text-slate-500 hover:border-white/15 focus:border-teal-400/60 focus:bg-white/[0.08] focus:outline-none focus:ring-2 focus:ring-teal-400/20'

const HeartIcon = ({ filled }) => (
  <svg
    viewBox="0 0 24 24"
    fill={filled ? 'currentColor' : 'none'}
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-4"
    aria-hidden="true"
  >
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
)

const CommentIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="size-4"
    aria-hidden="true"
  >
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </svg>
)

export default function Posts() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [filters, setFilters] = useState({
    category_id: '',
    q: '',
    sort: 'newest',
    type: '',
  })
  const [searchInput, setSearchInput] = useState('')
  const [page, setPage] = useState(1)
  const [posts, setPosts] = useState([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 })
  const [categories, setCategories] = useState([])
  const [games, setGames] = useState([])
  const [items, setItems] = useState([])
  const [voteReasons, setVoteReasons] = useState({})
  const [votingId, setVotingId] = useState(null)
  const [optionsError, setOptionsError] = useState('')
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPost, setEditingPost] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [postToDelete, setPostToDelete] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [postToReport, setPostToReport] = useState(null)
  const [reportReason, setReportReason] = useState('')
  const [reporting, setReporting] = useState(false)
  const [reportedPostIds, setReportedPostIds] = useState(() => new Set())
  const [likingId, setLikingId] = useState(null)
  const [openCommentsPostId, setOpenCommentsPostId] = useState(null)
  const [budgetSummary, setBudgetSummary] = useState(null)

  useEffect(() => {
    let active = true
    api.get('/budget/current').then((response) => { if (active) setBudgetSummary(response.data.data) }).catch(() => {})
    return () => { active = false }
  }, [])

  const selectedGame = useMemo(
    () => games.find((game) => game.title.toLocaleLowerCase() === form.game_name.trim().toLocaleLowerCase()),
    [games, form.game_name],
  )
  const listedItems = useMemo(
    () => items.filter((item) => selectedGame && Number(item.game_id) === Number(selectedGame.id)),
    [items, selectedGame],
  )

  const updateCommentCount = useCallback((postId, commentCount) => {
    setPosts((current) =>
      current.map((post) =>
        Number(post.id) === Number(postId)
          ? { ...post, comment_count: commentCount }
          : post,
      ),
    )
  }, [])

  const loadPosts = useCallback(async () => {
    const response = await api.get('/posts', {
      params: { ...filtersToParams(filters), page, limit: 10 },
    })
    return response.data.data
  }, [filters, page])

  useEffect(() => {
    let active = true
    api.get('/posts/meta')
      .then((metaResponse) => {
        if (!active) return
        const { categories: postCategories, games: postGames, items: postItems } =
          metaResponse.data.data
        setCategories(postCategories)
        setGames(postGames)
        setItems(postItems)
      })
      .catch((error) => {
        if (active) {
          setOptionsError(error.response?.data?.message || 'Unable to load filters.')
        }
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    loadPosts()
      .then((data) => {
        if (!active) return
        setPosts(data.posts)
        setPagination(data.pagination)
        setListError('')
      })
      .catch((error) => {
        if (active) {
          setListError(error.response?.data?.message || 'Unable to load posts.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [loadPosts, refreshKey])

  const updateFilter = (event) => {
    setLoading(true)
    setListError('')
    setPage(1)
    setFilters((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }))
  }

  const handleSearch = (event) => {
    event.preventDefault()
    setLoading(true)
    setListError('')
    setPage(1)
    setFilters((current) => ({ ...current, q: searchInput.trim() }))
  }

  const openCreateModal = () => {
    setEditingPost(null)
    setForm(emptyForm())
    setModalOpen(true)
  }

  const openEditModal = (post) => {
    setEditingPost(post)
    setForm({
      title: post.title,
      type: post.type,
      category_id: post.category_id == null ? '' : String(post.category_id),
      game_name: post.game_title || '',
      item_name: post.item_name || '',
      price: post.price == null ? '' : String(post.price),
      body: post.body,
    })
    setModalOpen(true)
  }

  const closeModal = () => {
    if (saving) return
    setModalOpen(false)
    setEditingPost(null)
  }

  const handleFormChange = (event) => {
    const { name, value } = event.target
    setForm((current) => ({
      ...current,
      [name]: value,
      ...(name === 'game_name' ? { item_name: '' } : {}),
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const game = games.find(
      (option) => option.title.toLocaleLowerCase() === form.game_name.trim().toLocaleLowerCase(),
    )
    const catalogItem = listedItems.find(
      (option) => option.name.toLocaleLowerCase() === form.item_name.trim().toLocaleLowerCase(),
    )
    const payload = {
      title: form.title.trim(),
      type: form.type,
      body: form.body.trim(),
      category_id: form.category_id ? Number(form.category_id) : null,
      game_id: game?.id ?? null,
      custom_game_title: form.game_name.trim() && !game ? form.game_name.trim() : null,
      item_id: catalogItem?.id ?? null,
      custom_item_name: form.item_name.trim() && !catalogItem ? form.item_name.trim() : null,
      price: form.price === '' ? null : Number(form.price),
    }

    setSaving(true)
    try {
      if (editingPost) {
        await api.patch(`/posts/${editingPost.id}`, payload)
        showToast('Post updated.')
      } else {
        await api.post('/posts', payload)
        showToast('Post created.')
      }
      setModalOpen(false)
      setEditingPost(null)
      setPage(1)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to save post.', 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleLike = async (post) => {
    setLikingId(post.id)
    try {
      const response = post.liked_by_me
        ? await api.delete(`/posts/${post.id}/like`)
        : await api.post(`/posts/${post.id}/like`)
      const { liked, likeCount } = response.data.data
      setPosts((current) =>
        current.map((item) =>
          item.id === post.id
            ? { ...item, liked_by_me: liked, like_count: likeCount }
            : item
        )
      )
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to update like.', 'error')
    } finally {
      setLikingId(null)
    }
  }

  const handleVote = async (post, verdict) => {
    setVotingId(post.id)
    try {
      const response = await api.put(`/posts/${post.id}/vote`, {
        verdict,
        reason: voteReasons[post.id]?.trim() || null,
      })
      const { vote, breakdown } = response.data.data
      setPosts((current) =>
        current.map((item) =>
          Number(item.id) === Number(post.id)
            ? {
                ...item,
                user_vote: vote.verdict,
                user_vote_reason: vote.reason,
                vote_buy_count: breakdown.buy,
                vote_wait_count: breakdown.wait,
                vote_save_count: breakdown.save,
              }
            : item,
        ),
      )
      setVoteReasons((current) => ({ ...current, [post.id]: vote.reason || '' }))
      showToast('Your vote has been recorded.')
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to record your vote.', 'error')
    } finally {
      setVotingId(null)
    }
  }

  const handleDelete = async () => {
    if (!postToDelete) return
    setDeleting(true)
    try {
      await api.delete(`/posts/${postToDelete.id}`)
      showToast('Post deleted.')
      setPostToDelete(null)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to delete post.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const closeReport = () => {
    if (reporting) return
    setPostToReport(null)
    setReportReason('')
  }

  const handleReport = async () => {
    if (!postToReport || reportReason.trim().length < 3) return
    setReporting(true)
    try {
      await api.post('/reports', { target_type: 'post', target_id: Number(postToReport.id), reason: reportReason.trim() })
      setReportedPostIds((current) => new Set(current).add(String(postToReport.id)))
      setPostToReport(null)
      setReportReason('')
      showToast('Report submitted for review.')
    } catch (error) {
      showToast(error.response?.data?.message || 'Unable to submit report.', 'error')
    } finally {
      setReporting(false)
    }
  }

  return (
    <div className="product-page product-discover mx-auto w-full max-w-[1440px] px-6 pb-16 pt-12 sm:px-10 lg:px-20 lg:pt-14">
      <header className="product-page-header mb-8">
        <div>
          <h1>Discover</h1>
          <p>Advice from players who have actually bought it.</p>
        </div>
        <Button as={Link} to="/posts/new" className="product-primary-action">+ New post</Button>
      </header>

      <div className="product-filters mb-8 grid items-end gap-4 rounded-2xl border border-slate-700/60 bg-slate-900/40 p-5 sm:grid-cols-2 lg:grid-cols-[minmax(240px,1.4fr)_minmax(150px,.8fr)_minmax(140px,.7fr)_auto] lg:p-6">
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            label="Search"
            name="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search a game or topic"
          />
          <Button type="submit" variant="secondary" className="mt-6 shrink-0">Search</Button>
        </form>
        <Select label="Category" name="category_id" value={filters.category_id} onChange={updateFilter}>
          <option value="">All categories</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </Select>
        <Select label="Sort" name="sort" value={filters.sort} onChange={updateFilter}>
          <option value="newest">Newest</option>
          <option value="popular">Most liked</option>
        </Select>
        <div className="flex flex-wrap gap-2">
          <Button as={Link} to="/posts/new">Create post</Button>
          <Button as={Link} to="/evaluations/new" variant="secondary">Evaluation</Button>
        </div>
      </div>

      <div className="product-post-tabs" role="group" aria-label="Post type">
        {[['', 'All posts'], ['discussion', 'Discussions'], ['evaluation', 'Evaluations']].map(([value, label]) => <button key={label} type="button" className={filters.type === value ? 'is-active' : ''} onClick={() => { setLoading(true); setPage(1); setFilters((current) => ({ ...current, type: value })) }}>{label}</button>)}
      </div>

      {optionsError && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-400/30 bg-rose-500/10 p-3.5 text-sm text-rose-200 backdrop-blur-md">
          {optionsError}
        </p>
      )}

      <div className="product-discover-grid grid items-start gap-8 lg:grid-cols-[1.65fr_1fr]">
      <div>
      <div className="product-section-heading"><h2>Recent conversations</h2><span>Sort: {filters.sort === 'popular' ? 'Most helpful' : 'Newest'}</span></div>
      {listError ? (
        <EmptyState title="Posts unavailable" description={listError} />
      ) : loading ? (
        <Card className="p-6"><Loader label="Loading posts…" /></Card>
      ) : posts.length === 0 ? (
        <EmptyState
          title="No posts found"
          description="Be the first to start a discussion."
          actionLabel="New post"
          onAction={openCreateModal}
        />
      ) : (
        <div className="product-post-list space-y-3">
          {posts.map((post) => {
            const isOwner = String(user?.id) === String(post.user_id)
            return (
              <Card key={post.id} className="product-post-card p-4 sm:p-5">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <p className="product-game-name">{post.game_title || post.category_name || 'Community'}</p>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="break-words text-lg font-semibold text-white"><Link to={`/posts/${post.id}`} className="hover:text-teal-300">{post.title}</Link></h2>
                      <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 backdrop-blur-md">
                        {typeLabel(post.type)}
                      </span>
                      {post.category_name && (
                        <span className="rounded-full border border-teal-300/20 bg-teal-400/10 px-2.5 py-1 text-xs text-teal-200">
                          {post.category_name}
                        </span>
                      )}
                      {post.is_pinned ? (
                        <span className="rounded-full border border-amber-300/30 bg-amber-400/10 px-2.5 py-1 text-xs text-amber-200">
                          Pinned
                        </span>
                      ) : null}
                      {post.is_locked ? (
                        <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-400">
                          Locked
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-400">
                      <Link to={`/users/${encodeURIComponent(post.author_username)}`} className="inline-flex items-center gap-2 font-medium hover:text-teal-300">
                        <Avatar src={post.author_avatar} name={post.author_username} size="size-7" />
                        {post.author_username}
                      </Link>
                      <span>· {timeAgo(post.created_at)}{post.game_title ? ` · ${post.game_title}` : ''}{post.item_name ? ` · ${post.item_name}` : ''}{post.price != null ? ` · ₱${Number(post.price).toFixed(2)}` : ''}</span>
                    </div>
                    <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                      {post.body}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-start gap-3 sm:items-end">
                    <div className="flex items-center gap-2 text-sm text-slate-400">
                      <Button
                        variant={post.liked_by_me ? 'secondary' : 'ghost'}
                        onClick={() => handleLike(post)}
                        disabled={likingId === post.id}
                        aria-label={post.liked_by_me ? 'Unlike post' : 'Like post'}
                        className={post.liked_by_me ? 'border-teal-300/30 text-teal-200' : ''}
                      >
                        <HeartIcon filled={Boolean(post.liked_by_me)} />
                        {Number(post.like_count)}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() =>
                          setOpenCommentsPostId((current) =>
                            Number(current) === Number(post.id) ? null : post.id,
                          )
                        }
                        aria-expanded={Number(openCommentsPostId) === Number(post.id)}
                        aria-label={`View comments on ${post.title}`}
                        className="min-h-9 gap-1.5 border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs text-slate-300 backdrop-blur-md"
                      >
                        <CommentIcon /> {Number(post.comment_count)}
                      </Button>
                    </div>
                    {isOwner && (
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => openEditModal(post)}>
                          Edit
                        </Button>
                        <Button variant="danger" onClick={() => setPostToDelete(post)}>
                          Delete
                        </Button>
                      </div>
                    )}
                    {!isOwner && <Button variant="ghost" onClick={() => setPostToReport(post)} disabled={reportedPostIds.has(String(post.id))} className="min-h-9 px-2 py-1.5 text-xs">{reportedPostIds.has(String(post.id)) ? 'Reported' : 'Report post'}</Button>}
                  </div>
                </div>
                {post.type === 'evaluation' && (
                  <EvaluationVoting
                    post={post}
                    reason={voteReasons[post.id] ?? post.user_vote_reason ?? ''}
                    onReasonChange={(reason) =>
                      setVoteReasons((current) => ({ ...current, [post.id]: reason }))
                    }
                    onVote={handleVote}
                    busy={votingId === post.id}
                  />
                )}
                {Number(openCommentsPostId) === Number(post.id) && (
                  <CommentThread
                    post={post}
                    userId={user?.id}
                    onCountChange={updateCommentCount}
                  />
                )}
              </Card>
            )
          })}
        </div>
      )}
      </div>
      <aside className="product-discover-rail">
        <div className="product-discover-rail-content">
        <section><h2>Your month at a glance</h2><p>{new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date())}</p>
          <div className="product-progress"><span style={{ width: `${Math.min(100, Math.max(0, Number(budgetSummary?.percentUsed) || 0))}%` }} /></div>
          <div className="product-budget-line"><strong>₱{Number(budgetSummary?.spent || 0).toLocaleString('en-PH')} spent</strong><span>{budgetSummary?.budget == null ? 'No budget set' : `of ₱${Number(budgetSummary.budget).toLocaleString('en-PH')} budget`}</span></div>
        </section>
        <section><h2>Before you buy</h2><h3>The 48-hour pause</h3><p>Save the item today. If you still want it in two days, compare it with your budget.</p><Link to="/wishlist" className="product-rail-button">Open wishlist</Link></section>
        <section><h2>Explore the community</h2><p>Read another player’s experience before deciding what to buy.</p><Link to="/evaluations/new" className="product-rail-button">Write an evaluation</Link></section>
        <p className="product-rail-quote">Small purchases add up. Your future self gets a vote.</p>
        </div>
      </aside>
      </div>

      <Pagination
        page={pagination.page}
        totalPages={pagination.totalPages}
        onPageChange={(nextPage) => {
          setLoading(true)
          setPage(nextPage)
        }}
        className="mt-8"
      />

      <Modal
        open={modalOpen}
        onClose={closeModal}
        title={
          editingPost
            ? 'Edit post'
            : form.type === 'evaluation'
              ? 'New purchase evaluation'
              : 'New post'
        }
        size="max-w-2xl"
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="post-form" disabled={saving}>
              {saving
                ? 'Saving…'
                : editingPost
                  ? 'Save changes'
                  : form.type === 'evaluation'
                    ? 'Publish evaluation'
                    : 'Post'}
            </Button>
          </>
        }
      >
        <form id="post-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Title"
              name="title"
              value={form.title}
              onChange={handleFormChange}
              maxLength={200}
              required
              placeholder="What's on your mind?"
            />
          </div>
          <Select label="Type" name="type" value={form.type} onChange={handleFormChange} required>
            {postTypes.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </Select>
          <Select label="Category (optional)" name="category_id" value={form.category_id} onChange={handleFormChange}>
            <option value="">No category</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>{category.name}</option>
            ))}
          </Select>
          <div>
            <Input
              label={form.type === 'evaluation' ? 'Game' : 'Game (optional)'}
              name="game_name"
              value={form.game_name}
              onChange={handleFormChange}
              maxLength={150}
              placeholder="Type a game"
              required={form.type === 'evaluation'}
            />
          </div>
          {form.type === 'evaluation' && (
            <div>
              <Input
              label="Item (optional)"
              name="item_name"
              value={form.item_name}
              onChange={handleFormChange}
              maxLength={150}
              placeholder="Type an item or choose a suggestion"
              list="post-item-options"
              />
              <datalist id="post-item-options">
                {listedItems.map((item) => <option key={item.id} value={item.name} />)}
              </datalist>
            </div>
          )}
          {form.type === 'evaluation' && (
            <Input
              label="Price paid"
              name="price"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={form.price}
              onChange={handleFormChange}
              placeholder="0.00"
              required
            />
          )}
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="post-body" className="block text-sm font-medium text-slate-200">
              Body
            </label>
            <textarea
              id="post-body"
              name="body"
              value={form.body}
              onChange={handleFormChange}
              maxLength={10000}
              rows={6}
              required
              className={glassField}
              placeholder="Share the details, pros and cons, or your experience…"
            />
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(postToReport)} onClose={closeReport} title="Report post" footer={<><Button variant="secondary" onClick={closeReport} disabled={reporting}>Cancel</Button><Button onClick={handleReport} disabled={reporting || reportReason.trim().length < 3}>{reporting ? 'Sending…' : 'Send report'}</Button></>}>
        <p className="mb-4 text-sm text-slate-400">{postToReport?.title}</p>
        <label htmlFor="feed-report-reason" className="text-sm font-semibold text-slate-200">Why are you reporting this post?</label>
        <textarea id="feed-report-reason" value={reportReason} onChange={(event) => setReportReason(event.target.value)} minLength={3} maxLength={500} rows={4} className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-900 p-3 text-sm text-white" />
        <p className="mt-2 text-xs text-slate-400">Your reason is shared with moderators. You can report this post once.</p>
      </Modal>

      <ConfirmDialog
        open={Boolean(postToDelete)}
        onClose={() => {
          if (!deleting) setPostToDelete(null)
        }}
        onConfirm={handleDelete}
        title="Delete post?"
        message={`Delete “${postToDelete?.title || ''}”? This cannot be undone.`}
        confirmText="Delete post"
        busy={deleting}
      />
    </div>
  )
}

function EvaluationVoting({ post, reason, onReasonChange, onVote, busy }) {
  const counts = {
    buy: Number(post.vote_buy_count || 0),
    wait: Number(post.vote_wait_count || 0),
    save: Number(post.vote_save_count || 0),
  }
  const total = counts.buy + counts.wait + counts.save
  const options = [
    { verdict: 'buy', label: 'Buy', color: 'bg-teal-400', selected: 'border-teal-300/50 bg-teal-400/15 text-teal-100' },
    { verdict: 'wait', label: 'Wait', color: 'bg-amber-300', selected: 'border-amber-300/50 bg-amber-300/15 text-amber-100' },
    { verdict: 'save', label: 'Save', color: 'bg-rose-400', selected: 'border-rose-300/50 bg-rose-400/15 text-rose-100' },
  ]

  return (
    <section className="mt-5 rounded-2xl border border-teal-300/15 bg-slate-950/35 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-white">Should you buy it?</h3>
          <p className="mt-1 text-xs text-slate-400">
            Community purchase evaluation
            {post.price != null ? ` · Price: $${Number(post.price).toFixed(2)}` : ''}
          </p>
        </div>
        {post.user_vote && (
          <span className="rounded-full border border-teal-300/20 bg-teal-400/10 px-2.5 py-1 text-xs text-teal-200">
            Your vote: {post.user_vote}
          </span>
        )}
      </div>

      <div className="mt-4">
        <div
          role="img"
          aria-label={`Vote breakdown: ${counts.buy} buy, ${counts.wait} wait, ${counts.save} save`}
          className="flex h-3 overflow-hidden rounded-full bg-white/10"
        >
          {options.map((option) => (
            <span
              key={option.verdict}
              className={option.color}
              style={{ width: total ? `${(counts[option.verdict] / total) * 100}%` : '0%' }}
            />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
          {options.map((option) => (
            <span key={option.verdict}>
              <span className="font-medium capitalize text-slate-200">{option.label}</span>
              {' '}{counts[option.verdict]}
            </span>
          ))}
          <span className="ml-auto">{total} {total === 1 ? 'vote' : 'votes'}</span>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <label htmlFor={`vote-reason-${post.id}`} className="block text-xs font-medium text-slate-300">
          Optional reason for your vote
        </label>
        <textarea
          id={`vote-reason-${post.id}`}
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
          maxLength={500}
          rows={2}
          placeholder="Share a little context (optional)"
          className="w-full rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-teal-300/50 focus:outline-none focus:ring-2 focus:ring-teal-300/15"
        />
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <Button
              key={option.verdict}
              variant="secondary"
              onClick={() => onVote(post, option.verdict)}
              disabled={busy}
              aria-pressed={post.user_vote === option.verdict}
              className={post.user_vote === option.verdict ? option.selected : ''}
            >
              {busy && post.user_vote === option.verdict ? 'Saving…' : option.label}
            </Button>
          ))}
        </div>
      </div>
    </section>
  )
}
