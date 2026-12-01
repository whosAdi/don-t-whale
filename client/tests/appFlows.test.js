import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import api from '../src/api/firestoreApi'
import { firebaseAuth } from '../src/api/firebase'

const member = { email: 'member@example.test', password: 'DemoPass123!' }
const admin = { email: 'admin@example.test', password: 'DemoPass123!' }

describe('Firestore app actions against local demo emulators', () => {
  beforeAll(async () => { await signInWithEmailAndPassword(firebaseAuth, member.email, member.password) })
  afterAll(async () => { await signOut(firebaseAuth) })

  test('loads personal finance and community screens', async () => {
    const [budget, expenses, wishlist, posts, comments, profile, notices] = await Promise.all([
      api.get('/budget/current'), api.get('/expenses'), api.get('/wishlist'),
      api.get('/posts'), api.get('/posts/1/comments'), api.get('/profile/me'), api.get('/notifications'),
    ])
    expect(budget.data.data.budget).toBe(100)
    expect(expenses.data.data.expenses[0].game_title).toBe('Test Game')
    expect(wishlist.data.data.items[0].title).toBe('Next Game')
    expect(posts.data.data.posts[0].author_username).toBe('member')
    expect(comments.data.data.comments[0].author_username).toBe('friend')
    expect(profile.data.data.user.username).toBe('member')
    expect(notices.data.data.replies[0].author).toBe('friend')
  })

  test('returns filtered spending report with game and category totals', async () => {
    const month = new Date().toISOString().slice(0, 7)
    const report = (await api.get('/reports/spending', { params: { start: `${month}-01`, end: `${month}-31` } })).data.data
    expect(report.total).toBeGreaterThanOrEqual(25)
    expect(report.byGame.some((item) => item.name === 'Test Game')).toBe(true)
    expect(report.byCategory.some((item) => item.name === 'Game')).toBe(true)
    expect(report.wishlistTotal).toBe(30)
  })

  test('saves a budget and expense, then removes the expense', async () => {
    expect((await api.put('/budget/current', { amount: 120 })).data.data.budget).toBe(120)
    const created = (await api.post('/expenses', {
      title: 'Second Game', type: 'game', amount: 15, expense_date: new Date().toISOString().slice(0, 10),
      game_id: 1, platform_id: 1,
    })).data.data.expense
    expect(created.game_title).toBe('Test Game')
    expect((await api.get('/expenses')).data.data.totals.count).toBe(2)
    await api.delete(`/expenses/${created.id}`)
    expect((await api.get('/expenses')).data.data.totals.count).toBe(1)
  })

  test('records a wishlist purchase and check-in atomically', async () => {
    const result = (await api.post('/wishlist/1/purchase', {
      amount: 20, purchase_date: new Date().toISOString().slice(0, 10), expense_type: 'game', mood: 'happy', regret_rating: 2,
    })).data.data
    expect(result.wishlist_id).toBe(1)
    expect((await api.get('/wishlist')).data.data.items.find((item) => item.id === 1).status).toBe('purchased')
    await api.patch('/wishlist/1/check-in', { regret_rating: 3, still_playing: false })
    const item = (await api.get('/wishlist')).data.data.items.find((entry) => entry.id === 1)
    expect(item.regret_rating).toBe(3)
    expect(item.still_playing).toBe(0)
  })

  test('creates, likes, comments on, and deletes a post', async () => {
    const post = (await api.post('/posts', {
      title: 'A new discussion', type: 'discussion', body: 'Trying out Firestore', category_id: 1,
    })).data.data.post
    expect(post.author_username).toBe('member')
    expect((await api.post(`/posts/${post.id}/like`)).data.data.likeCount).toBe(1)
    const comment = (await api.post(`/posts/${post.id}/comments`, { body: 'First reply' })).data.data.comment
    expect(comment.body).toBe('First reply')
    await api.delete(`/posts/${post.id}/comments/${comment.id}`)
    await api.delete(`/posts/${post.id}`)
    await expect(api.get(`/posts/${post.id}`)).rejects.toThrow('Post not found')
  })

  test('creates reply, vote, and budget notices and allows one report per target', async () => {
    const evaluation = (await api.post('/posts', { title: 'Evaluate a game', type: 'evaluation', body: 'Would you buy it?', category_id: 1, game_id: 1, price: 20 })).data.data.post
    await signOut(firebaseAuth)
    await signInWithEmailAndPassword(firebaseAuth, 'friend@example.test', 'DemoPass123!')
    const comment = (await api.post('/posts/1/comments', { body: 'A new reply for the author' })).data.data.comment
    expect(comment.body).toBe('A new reply for the author')
    await api.put(`/posts/${evaluation.id}/vote`, { verdict: 'buy', reason: 'Worth it' })
    const trending = (await api.get('/posts', { params: { type: 'evaluation', sort: 'trending', limit: 3 } })).data.data.posts
    expect(trending[0].id).toBe(evaluation.id)
    await api.post('/reports', { target_type: 'post', target_id: 1, reason: 'Needs a review' })
    await expect(api.post('/reports', { target_type: 'post', target_id: 1, reason: 'Again' })).rejects.toThrow('already reported')
    await signOut(firebaseAuth)
    await signInWithEmailAndPassword(firebaseAuth, member.email, member.password)
    const notices = (await api.get('/notifications/summary')).data.data
    expect(notices.notices.some((item) => item.type === 'reply')).toBe(true)
    expect(notices.notices.some((item) => item.type === 'vote')).toBe(true)
    const reply = notices.notices.find((item) => item.type === 'reply')
    await api.patch(`/notifications/${reply.id}/read`)
    expect((await api.get('/notifications/summary')).data.data.unreadCount).toBe(notices.unreadCount - 1)
    await api.put('/budget/current', { amount: 100 })
    const expense = (await api.post('/expenses', { title: 'Budget warning test', type: 'game', amount: 50, expense_date: new Date().toISOString().slice(0, 10) })).data.data.expense
    expect((await api.get('/notifications/summary')).data.data.notices.some((item) => item.type === 'budget_warning')).toBe(true)
    await api.delete(`/expenses/${expense.id}`)
    await api.delete(`/posts/${evaluation.id}`)
  })

  test('members can follow profiles and exchange private messages', async () => {
    const members = (await api.get('/members')).data.data.members
    expect(members.some((person) => person.username === 'friend')).toBe(true)
    await api.post('/social/3/follow')
    expect((await api.get('/social/3/follows')).data.data.isFollowing).toBe(true)
    await expect(api.post('/messages', { recipient_id: '2', body: 'To myself' })).rejects.toThrow()
    await api.post('/messages', { recipient_id: '3', body: 'Hello friend' })
    await signOut(firebaseAuth)
    await signInWithEmailAndPassword(firebaseAuth, 'friend@example.test', 'DemoPass123!')
    const inbox = (await api.get('/messages')).data.data.messages
    expect(inbox.some((item) => item.sender_id === '2' && item.body === 'Hello friend')).toBe(true)
    await api.post('/messages', { recipient_id: '2', body: 'Hello back' })
    await signOut(firebaseAuth)
    await signInWithEmailAndPassword(firebaseAuth, member.email, member.password)
    expect((await api.get('/messages')).data.data.messages.some((item) => item.body === 'Hello back')).toBe(true)
    await api.delete('/social/3/follow')
    expect((await api.get('/social/3/follows')).data.data.isFollowing).toBe(false)
  })

  test('staff dashboard and catalog load with restricted access', async () => {
    await expect(api.get('/admin/stats')).rejects.toThrow()
    await signOut(firebaseAuth)
    await signInWithEmailAndPassword(firebaseAuth, admin.email, admin.password)
    const [stats, users, catalog, moderation, analytics] = await Promise.all([
      api.get('/admin/stats'), api.get('/admin/users'), api.get('/admin/catalog'),
      api.get('/admin/moderation'), api.get('/admin/analytics'),
    ])
    expect(stats.data.data.totalUsers).toBe(3)
    expect(users.data.data.users.length).toBe(3)
    expect(catalog.data.data.games[0].title).toBe('Test Game')
    expect(moderation.data.data.posts[0].title).toBe('Welcome')
    expect(analytics.data.data.spending).toBeGreaterThan(0)
  })

  test('catalog CRUD is audited and the cross-user overviews are populated', async () => {
    const created = (await api.post('/admin/catalog/categories', { name: 'Reviews', type: 'post' })).data.data
    await api.patch(`/admin/catalog/categories/${created.id}`, { name: 'Reviews updated' })
    expect((await api.get('/admin/catalog')).data.data.categories.some((item) => item.name === 'Reviews updated')).toBe(true)
    await expect(api.delete('/admin/catalog/categories/1')).rejects.toThrow('used by posts')
    await api.delete(`/admin/catalog/categories/${created.id}`)
    const signals = (await api.get('/admin/signals')).data.data
    expect(signals.wishlists.some((item) => item.username === 'member')).toBe(true)
    expect(signals.purchases.length).toBeGreaterThan(0)
    const month = new Date().toISOString().slice(0, 7)
    const analytics = (await api.get('/admin/analytics', { params: { start: `${month}-01`, end: `${month}-31` } })).data.data
    expect(analytics.byGame.some((item) => item.name === 'Test Game')).toBe(true)
    expect(analytics.byCategory.some((item) => item.name === 'Game')).toBe(true)
    const audit = (await api.get('/admin/audit')).data.data.entries
    expect(audit.filter((item) => item.target_type === 'categories' && item.target_id === created.id).length).toBe(3)
  })

  test('staff can delete community content with an audit record', async () => {
    await api.delete('/admin/moderation/comments/1', { data: { reason: 'Abusive comment' } })
    await api.delete('/admin/moderation/posts/1', { data: { reason: 'Abusive post' } })
    const moderation = (await api.get('/admin/moderation')).data.data
    expect(moderation.comments.some((item) => item.id === 1)).toBe(false)
    expect(moderation.posts.some((item) => item.id === 1)).toBe(false)
    const audit = (await api.get('/admin/audit')).data.data.entries
    expect(audit.filter((item) => item.action === 'content.delete').length).toBe(2)
  })
})
