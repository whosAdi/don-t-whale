import {
  account, all, create, matching, modify, newest, now, one, ref,
  remove, sameId, setDoc, writeBatch, firestore,
} from './firestoreStore'
import { notifyReply, notifyVote } from './firestoreNotices'

const invalid = (message) => { throw new Error(message) }
const byName = (left, right) => String(left.name || left.title).localeCompare(String(right.name || right.title))

async function visiblePosts() {
  return matching('posts', 'is_hidden', 0)
}
async function visibleComments() {
  return matching('comments', 'is_hidden', 0)
}
async function visiblePost(id) {
  let post
  try { post = await one('posts', id) }
  catch (error) {
    if (error.code === 'permission-denied') invalid('Post not found')
    throw error
  }
  if (!post || post.is_hidden) invalid('Post not found')
  return post
}

async function communityData() {
  const [profiles, categories, games, items, likes, votes, comments] = await Promise.all([
    all('public_profiles'), all('categories'), all('games'), all('items'),
    all('likes'), all('votes'), visibleComments(),
  ])
  return { profiles, categories, games, items, likes, votes, comments }
}

function decoratePost(post, userId, data) {
  const { profiles, categories, games, items, likes, votes, comments } = data
  const author = profiles.find((profile) => sameId(profile.id, post.user_id))
  const postLikes = likes.filter((like) => like.target_type === 'post' && sameId(like.target_id, post.id))
  const postVotes = votes.filter((vote) => sameId(vote.post_id, post.id))
  const mine = postVotes.find((vote) => sameId(vote.user_id, userId))
  return {
    ...post,
    category_name: categories.find((category) => sameId(category.id, post.category_id))?.name ?? null,
    game_title: post.custom_game_title || games.find((game) => sameId(game.id, post.game_id))?.title || null,
    item_name: post.custom_item_name || items.find((item) => sameId(item.id, post.item_id))?.name || null,
    author_username: author?.username ?? 'Member', author_avatar: author?.avatar ?? null,
    like_count: postLikes.length, comment_count: comments.filter((comment) => sameId(comment.post_id, post.id)).length,
    liked_by_me: postLikes.some((like) => sameId(like.user_id, userId)),
    vote_buy_count: postVotes.filter((vote) => vote.verdict === 'buy').length,
    vote_wait_count: postVotes.filter((vote) => vote.verdict === 'wait').length,
    vote_save_count: postVotes.filter((vote) => vote.verdict === 'save').length,
    user_vote: mine?.verdict ?? null, user_vote_reason: mine?.reason ?? null,
  }
}

export async function postMeta() {
  const [categories, games, items] = await Promise.all([all('categories'), all('games'), all('items')])
  return { categories: categories.filter((item) => item.type === 'post').sort(byName), games: games.sort(byName), items: items.sort(byName) }
}

export async function listPosts(params = {}) {
  const user = await account()
  const [posts, data] = await Promise.all([visiblePosts(), communityData()])
  const search = String(params.q || '').toLowerCase()
  const rows = posts.filter((post) =>
    (!params.category_id || sameId(post.category_id, params.category_id)) &&
    (!params.type || post.type === params.type) &&
    (!search || String(post.title).toLowerCase().includes(search) || String(post.body).toLowerCase().includes(search))
  ).map((post) => decoratePost(post, user.id, data))
  rows.sort((left, right) => (params.sort === 'trending' ? 0 : Number(Boolean(right.is_pinned)) - Number(Boolean(left.is_pinned))) ||
    (params.sort === 'trending' ?
      (right.vote_buy_count + right.vote_wait_count + right.vote_save_count) * 2 + right.like_count + right.comment_count -
      ((left.vote_buy_count + left.vote_wait_count + left.vote_save_count) * 2 + left.like_count + left.comment_count) : 0) ||
    (params.sort === 'popular' ? right.like_count - left.like_count : 0) || newest(left, right))
  const limit = Math.min(Math.max(Number(params.limit) || 10, 1), 50)
  const total = rows.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const page = Math.min(Math.max(Number(params.page) || 1, 1), totalPages)
  return { posts: rows.slice((page - 1) * limit, page * limit), pagination: { page, limit, total, totalPages } }
}

export async function getPost(id) {
  const user = await account()
  const [post, data] = await Promise.all([visiblePost(id), communityData()])
  return { post: decoratePost(post, user.id, data) }
}

function postFields(body) {
  const fields = Object.fromEntries(['type', 'title', 'body', 'category_id', 'game_id',
    'custom_game_title', 'item_id', 'custom_item_name', 'price']
    .filter((field) => body[field] !== undefined).map((field) => [field, body[field]]))
  if (fields.game_id != null) fields.custom_game_title = null
  if (fields.item_id != null) fields.custom_item_name = null
  if (fields.price !== undefined && fields.price !== null) fields.price = Number(fields.price)
  return fields
}

export async function savePost(id, body) {
  const user = await account()
  const current = id ? await visiblePost(id) : null
  if (current && !sameId(current.user_id, user.id)) invalid('Post not found')
  const fields = postFields(body)
  const next = { ...current, ...fields }
  if (next.type === 'evaluation' &&
    (!next.game_id && !next.item_id && !next.custom_game_title && !next.custom_item_name || next.price == null)) {
    invalid('Evaluations need a game or item and a price')
  }
  if (next.item_id != null) {
    const item = await one('items', next.item_id)
    if (!item || !sameId(item.game_id, next.game_id)) invalid('The selected item does not belong to the selected game')
  }
  const post = current
    ? await modify('posts', id, { ...fields, updated_at: now() })
    : await create('posts', {
      user_id: user.id, type: fields.type || 'discussion', title: fields.title,
      body: fields.body, category_id: fields.category_id ?? null, game_id: fields.game_id ?? null,
      custom_game_title: fields.custom_game_title ?? null, item_id: fields.item_id ?? null,
      custom_item_name: fields.custom_item_name ?? null, price: fields.price ?? null,
      is_hidden: 0, is_pinned: 0, is_locked: 0, created_at: now(), updated_at: now(),
    })
  return getPost(post.id)
}

export async function deletePost(id) {
  const user = await account()
  const post = await one('posts', id)
  if (!post || !sameId(post.user_id, user.id)) invalid('Post not found')
  const [comments, likes, votes] = await Promise.all([matching('comments', 'post_id', post.id), all('likes'), all('votes')])
  const children = [
    ...comments.map((item) => ref('comments', item.id)),
    ...likes.filter((item) => (item.target_type === 'post' && sameId(item.target_id, id)) ||
      (item.target_type === 'comment' && comments.some((comment) => sameId(comment.id, item.target_id))))
      .map((item) => ref('likes', item.id)),
    ...votes.filter((item) => sameId(item.post_id, id)).map((item) => ref('votes', item.id)),
  ]
  for (let index = 0; index < children.length; index += 400) {
    const batch = writeBatch(firestore)
    children.slice(index, index + 400).forEach((document) => batch.delete(document))
    await batch.commit()
  }
  await remove('posts', id)
  return { id: post.id }
}

export async function toggleLike(type, id, liked) {
  const user = await account()
  const target = await one(type === 'post' ? 'posts' : 'comments', id)
  if (!target || target.is_hidden) invalid('Content not found')
  if (type === 'comment') await visiblePost(target.post_id)
  const likes = await matching('likes', 'target_id', target.id)
  const mine = likes.find((like) => like.target_type === type && sameId(like.user_id, user.id))
  if (liked && !mine) {
    const likeId = `${type}:${target.id}:${user.id}`
    await setDoc(ref('likes', likeId), { id: likeId, user_id: user.id, target_type: type, target_id: target.id, created_at: now() })
  }
  if (!liked && mine) await remove('likes', mine.id)
  const current = await matching('likes', 'target_id', target.id)
  return { liked, likeCount: current.filter((like) => like.target_type === type).length }
}

export async function votePost(id, body) {
  const user = await account()
  const post = await visiblePost(id)
  if (post.type !== 'evaluation') invalid('Only evaluation posts accept votes')
  if (!['buy', 'wait', 'save'].includes(body.verdict)) invalid('Invalid vote')
  const votes = await matching('votes', 'post_id', post.id)
  const mine = votes.find((vote) => sameId(vote.user_id, user.id))
  const reason = body.reason?.trim() || null
  if (mine) await modify('votes', mine.id, { verdict: body.verdict, reason })
  else {
    const voteId = `${post.id}:${user.id}`
    await setDoc(ref('votes', voteId), { id: voteId, post_id: post.id, user_id: user.id, verdict: body.verdict, reason, created_at: now() })
    await notifyVote(post)
  }
  const current = await matching('votes', 'post_id', post.id)
  const breakdown = { buy: 0, wait: 0, save: 0, total: current.length }
  current.forEach((vote) => { breakdown[vote.verdict] += 1 })
  return { vote: { verdict: body.verdict, reason }, breakdown }
}

function decorateComment(comment, userId, data) {
  const author = data.profiles.find((profile) => sameId(profile.id, comment.user_id))
  const likes = data.likes.filter((like) => like.target_type === 'comment' && sameId(like.target_id, comment.id))
  return {
    ...comment, parent_id: data.comments.some((item) => sameId(item.id, comment.parent_id)) ? comment.parent_id : null,
    author_username: author?.username || 'Member', author_avatar: author?.avatar || null,
    like_count: likes.length, liked_by_me: likes.some((like) => sameId(like.user_id, userId)),
  }
}

export async function listComments(postId) {
  const user = await account()
  const [post, comments, likes, profiles] = await Promise.all([
    visiblePost(postId), visibleComments(), all('likes'), all('public_profiles'),
  ])
  const rows = comments.filter((item) => sameId(item.post_id, postId))
    .sort((left, right) => String(left.created_at).localeCompare(String(right.created_at)) || Number(left.id) - Number(right.id))
  const data = { profiles, likes, comments: rows }
  return { comments: rows.map((item) => decorateComment(item, user.id, data)), post: { id: post.id, is_locked: Boolean(post.is_locked) } }
}

export async function saveComment(postId, commentId, body) {
  const user = await account()
  const post = await visiblePost(postId)
  if (!commentId && post.is_locked) invalid('This post is locked and cannot receive new comments')
  const text = String(body.body || '').trim()
  if (!text || text.length > 5000) invalid('Comment must be 1-5000 characters')
  if (body.parent_id != null) {
    const parent = await one('comments', body.parent_id)
    if (!parent || parent.is_hidden || !sameId(parent.post_id, postId)) invalid('Reply target is not a visible comment on this post')
  }
  const comment = commentId ? await one('comments', commentId) : null
  if (commentId && (!comment || !sameId(comment.user_id, user.id) || !sameId(comment.post_id, postId) || comment.is_hidden)) invalid('Comment not found')
  const saved = comment
    ? await modify('comments', commentId, { body: text })
    : await create('comments', { post_id: post.id, user_id: user.id, parent_id: body.parent_id ?? null, body: text, is_hidden: 0, created_at: now() })
  if (!comment) await notifyReply(saved, post)
  const data = await listComments(postId)
  return { comment: data.comments.find((item) => sameId(item.id, saved.id)) }
}

export async function deleteComment(postId, commentId) {
  const user = await account()
  const comment = await one('comments', commentId)
  if (!comment || !sameId(comment.post_id, postId) || !sameId(comment.user_id, user.id)) invalid('Comment not found')
  const likes = await matching('likes', 'target_id', comment.id)
  const batch = writeBatch(firestore)
  likes.filter((like) => like.target_type === 'comment').forEach((like) => batch.delete(ref('likes', like.id)))
  batch.delete(ref('comments', comment.id))
  await batch.commit()
  return { id: comment.id }
}
