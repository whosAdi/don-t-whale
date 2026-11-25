import {
  account, all, create, firestore, modify, newest, now, one, ref,
  remove, sameId, sum, writeBatch,
} from './firestoreStore'

const invalid = (message) => { throw new Error(message) }
const byName = (left, right) => String(left.title || left.name).localeCompare(String(right.title || right.name))

async function staff(adminOnly = false) {
  const user = await account()
  if (adminOnly ? user.role !== 'admin' : !['admin', 'moderator'].includes(user.role)) invalid('Staff role required')
  return user
}

async function audit(user, action, targetType, targetId, details = {}) {
  await create('audit_logs', {
    admin_id: user.id, action, target_type: targetType, target_id: targetId,
    details, created_at: now(),
  })
}

export async function adminRead(name) {
  await staff()
  if (name === 'stats') {
    const [users, posts, reports, expenses, votes] = await Promise.all([
      all('users'), all('posts'), all('reports'), all('expenses'), all('votes'),
    ])
    const week = Date.now() - 7 * 86400000
    return {
      totalUsers: users.length, newUsers: users.filter((item) => Date.parse(item.created_at) >= week).length,
      totalPosts: posts.length, pendingReports: reports.filter((item) => item.status === 'pending').length,
      trackedSpending: sum(expenses, 'amount'),
      votes: Object.fromEntries(['buy', 'wait', 'save'].map((verdict) => [verdict, votes.filter((vote) => vote.verdict === verdict).length])),
    }
  }
  if (name === 'users') return { users: (await all('users')).sort((a, b) => Number(b.id) - Number(a.id)).slice(0, 200) }
  if (name === 'moderation') {
    const [posts, comments, users] = await Promise.all([all('posts'), all('comments'), all('users')])
    return {
      posts: posts.sort(newest).slice(0, 100).map((item) => ({
        ...item, author: users.find((user) => sameId(user.id, item.user_id))?.username || 'Member',
      })),
      comments: comments.sort(newest).slice(0, 100).map((item) => ({
        ...item, author: users.find((user) => sameId(user.id, item.user_id))?.username || 'Member',
        post_title: posts.find((post) => sameId(post.id, item.post_id))?.title || null,
      })),
    }
  }
  if (name === 'reports') {
    const [reports, users, posts, comments] = await Promise.all([
      all('reports'), all('users'), all('posts'), all('comments'),
    ])
    return { reports: reports.sort(newest).slice(0, 100).map((report) => {
      const target = (report.target_type === 'post' ? posts : comments)
        .find((item) => sameId(item.id, report.target_id))
      const author = users.find((user) => sameId(user.id, target?.user_id))
      return {
        ...report,
        reporter_name: users.find((user) => sameId(user.id, report.reporter_id))?.username || 'Member',
        author_name: author?.username || null, author_id: author?.id || null,
        target_summary: target?.title || target?.body?.slice(0, 100) || null,
      }
    }) }
  }
  if (name === 'evaluations') {
    const [posts, games, votes] = await Promise.all([all('posts'), all('games'), all('votes')])
    return { evaluations: posts.filter((post) => post.type === 'evaluation').sort(newest).slice(0, 100).map((post) => {
      const related = votes.filter((vote) => sameId(vote.post_id, post.id))
      return {
        ...post, item: games.find((game) => sameId(game.id, post.game_id))?.title || post.custom_game_title || post.title,
        buy: related.filter((vote) => vote.verdict === 'buy').length,
        wait: related.filter((vote) => vote.verdict === 'wait').length,
        save: related.filter((vote) => vote.verdict === 'save').length,
      }
    }) }
  }
  if (name === 'catalog') {
    const [games, items, categories, platforms] = await Promise.all([
      all('games'), all('items'), all('categories'), all('platforms'),
    ])
    return { games: games.sort(byName), items: items.sort(byName), categories: categories.sort(byName), platforms: platforms.sort(byName) }
  }
  if (name === 'taxonomy') {
    const [categories, platforms, posts, expenses] = await Promise.all([
      all('categories'), all('platforms'), all('posts'), all('expenses'),
    ])
    return {
      categories: categories.filter((category) => category.type === 'post').sort(byName).map((category) => ({
        ...category, count: posts.filter((post) => sameId(post.category_id, category.id)).length,
      })),
      platforms: platforms.sort(byName).map((platform) => ({
        ...platform, count: expenses.filter((expense) => sameId(expense.platform_id, platform.id)).length,
      })),
    }
  }
  if (name === 'signals') {
    const [wishlists, purchases, expenses, games] = await Promise.all([
      all('wishlists'), all('purchases'), all('expenses'), all('games'),
    ])
    const groups = new Map()
    wishlists.forEach((wish) => {
      const game = games.find((item) => sameId(item.id, wish.game_id))?.title || wish.custom_game_title || wish.title
      const group = groups.get(game) || { game, wishlists: 0, purchases: 0, ratings: [] }
      group[wish.status === 'purchased' ? 'purchases' : 'wishlists'] += 1
      const purchase = purchases.find((item) => sameId(item.wishlist_id, wish.id))
      const expense = expenses.find((item) => sameId(item.id, purchase?.expense_id))
      if (expense?.regret_rating != null) group.ratings.push(Number(expense.regret_rating))
      groups.set(game, group)
    })
    return { signals: [...groups.values()].map((group) => ({
      game: group.game, wishlists: group.wishlists, purchases: group.purchases,
      average_regret: group.ratings.length ? sum(group.ratings.map((rating) => ({ rating })), 'rating') / group.ratings.length : null,
    })).sort((a, b) => b.wishlists - a.wishlists) }
  }
  if (name === 'analytics') {
    const [users, posts, games, expenses] = await Promise.all([
      all('users'), all('posts'), all('games'), all('expenses'),
    ])
    const months = new Map()
    users.forEach((user) => {
      const month = String(user.created_at || '').slice(0, 7)
      months.set(month, (months.get(month) || 0) + 1)
    })
    const discussed = new Map()
    posts.forEach((post) => {
      const title = games.find((game) => sameId(game.id, post.game_id))?.title || post.custom_game_title
      if (title) discussed.set(title, (discussed.get(title) || 0) + 1)
    })
    return {
      growth: [...months].map(([month, total]) => ({ month, total })).sort((a, b) => a.month.localeCompare(b.month)).slice(-12),
      games: [...discussed].map(([title, count]) => ({ title, posts: count })).sort((a, b) => b.posts - a.posts).slice(0, 10),
      spending: sum(expenses, 'amount'),
    }
  }
  if (name === 'audit') {
    const [entries, users] = await Promise.all([all('audit_logs'), all('users')])
    return { entries: entries.sort(newest).slice(0, 200).map((item) => ({
      ...item, admin_name: users.find((user) => sameId(user.id, item.admin_id))?.username || null,
    })) }
  }
  invalid('Admin page not found')
}

export async function updateUser(id, body) {
  const actor = await staff()
  const target = await one('users', id)
  if (!target) invalid('User not found')
  if (sameId(target.id, actor.id)) invalid('You cannot change your own account')
  if (body.role && actor.role !== 'admin') invalid('Admin role required to change roles')
  if (body.status === 'banned' && actor.role !== 'admin') invalid('Admin role required to ban users')
  if (body.role && !['user', 'moderator', 'admin'].includes(body.role)) invalid('Invalid role')
  if (body.status && !['active', 'suspended', 'banned'].includes(body.status)) invalid('Invalid status')
  const fields = Object.fromEntries(['role', 'status'].filter((key) => body[key] !== undefined).map((key) => [key, body[key]]))
  const batch = writeBatch(firestore)
  batch.update(ref('users', id), fields)
  if (fields.status !== undefined) batch.update(ref('public_profiles', id), { status: fields.status })
  await batch.commit()
  await audit(actor, 'user.update', 'user', target.id, fields)
  return { user: { ...target, ...fields } }
}

export async function moderate(type, id, body) {
  const actor = await staff()
  if (!['posts', 'comments'].includes(type)) invalid('Invalid content')
  const target = await one(type, id)
  if (!target) invalid('Content not found')
  const fields = Object.fromEntries(['is_hidden', 'is_pinned', 'is_locked']
    .filter((key) => body[key] !== undefined && (type === 'posts' || key === 'is_hidden'))
    .map((key) => [key, body[key] ? 1 : 0]))
  if (!Object.keys(fields).length) invalid('Provide moderation flags')
  if (fields.is_hidden && !String(body.reason || '').trim()) invalid('A reason is required to hide content')
  await modify(type, id, fields)
  await audit(actor, 'content.moderate', type, target.id, { ...fields, reason: body.reason || null })
  return null
}

export async function reviewReport(id, body) {
  const actor = await staff()
  const report = await one('reports', id)
  if (!report || report.status !== 'pending') invalid('Report not found')
  if (!['dismiss', 'resolve', 'hide', 'warn', 'ban'].includes(body.action) || !String(body.note || '').trim()) invalid('Action and internal note are required')
  if (body.action === 'ban' && actor.role !== 'admin') invalid('Admin role required to ban users')
  const targetType = report.target_type === 'post' ? 'posts' : 'comments'
  const target = await one(targetType, report.target_id)
  const batch = writeBatch(firestore)
  batch.update(ref('reports', report.id), { status: body.action === 'dismiss' ? 'dismissed' : 'resolved', reviewed_by: actor.id })
  if (body.action === 'hide' && target) batch.update(ref(targetType, target.id), { is_hidden: 1 })
  if (body.action === 'ban' && target) {
    batch.update(ref('users', target.user_id), { status: 'banned' })
    batch.update(ref('public_profiles', target.user_id), { status: 'banned' })
  }
  if (body.action === 'warn' && target) {
    const id = Date.now() * 1000 + Math.floor(Math.random() * 1000)
    batch.set(ref('notifications', id), {
      id, user_id: target.user_id, type: 'warning', message: body.note,
      link: targetType === 'posts' ? `/posts/${target.id}` : `/posts/${target.post_id}`,
      is_read: 0, created_at: now(),
    })
  }
  await batch.commit()
  await audit(actor, `report.${body.action}`, 'report', report.id, { note: body.note, target_type: report.target_type, target_id: report.target_id })
  return null
}

export async function evaluationVotes(id) {
  await staff()
  const [votes, users] = await Promise.all([all('votes'), all('users')])
  return { votes: votes.filter((vote) => sameId(vote.post_id, id)).sort(newest).map((vote) => ({
    ...vote, username: users.find((user) => sameId(user.id, vote.user_id))?.username || 'Member',
  })) }
}

export async function deleteEvaluationVote(postId, voteId, reason) {
  const actor = await staff()
  if (!String(reason || '').trim()) invalid('Vote and reason are required')
  const vote = await one('votes', voteId)
  if (!vote || !sameId(vote.post_id, postId)) invalid('Vote not found')
  await remove('votes', voteId)
  await audit(actor, 'evaluation.vote.remove', 'vote', vote.id, { ...vote, reason })
  return null
}

const catalogTables = ['games', 'items', 'categories', 'platforms']
const fields = {
  games: ['title', 'genre', 'image_url', 'description'],
  items: ['game_id', 'name', 'type', 'price', 'image_url'],
  categories: ['name', 'type'], platforms: ['name'],
}
const references = {
  games: [['items', 'game_id'], ['posts', 'game_id'], ['wishlists', 'game_id'], ['expenses', 'game_id']],
  items: [['posts', 'item_id'], ['wishlists', 'item_id']],
  categories: [['posts', 'category_id']], platforms: [['expenses', 'platform_id']],
}

export async function saveCatalog(type, id, body) {
  const actor = await staff(true)
  if (!catalogTables.includes(type)) invalid('Invalid catalog type')
  const values = Object.fromEntries(fields[type].filter((field) => body[field] !== undefined).map((field) => [field,
    field === 'price' ? Number(body[field]) : body[field],
  ]))
  if (type === 'items' && values.game_id != null && !(await one('games', values.game_id))) invalid('Game not found')
  const row = id ? await modify(type, id, values) : await create(type, { ...values, ...(type === 'games' ? { created_at: now() } : {}) })
  await audit(actor, id ? 'catalog.update' : 'catalog.create', type, row.id, values)
  return { id: row.id }
}

export async function deleteCatalog(type, id) {
  const actor = await staff(true)
  if (!catalogTables.includes(type)) invalid('Invalid catalog type')
  const target = await one(type, id)
  if (!target) invalid('Catalog entry not found')
  for (const [table, field] of references[type]) {
    if ((await all(table)).some((item) => sameId(item[field], id))) invalid(`This entry is used by ${table}`)
  }
  await remove(type, id)
  await audit(actor, 'catalog.delete', type, target.id)
  return null
}
