const sameId = (left, right) => left != null && right != null && String(left) === String(right)
const visible = (item) => Number(item.is_hidden) === 0

export function buildProfileActivity(userId, posts, comments) {
  const visiblePosts = posts.filter(visible)
  const postsById = new Map(visiblePosts.map((post) => [String(post.id), post]))
  const authoredPosts = visiblePosts.filter((post) => sameId(post.user_id, userId)).map((post) => ({
    id: post.id, type: 'post', post_id: post.id, title: post.title,
    text: post.body || '', created_at: post.created_at,
  }))
  const authoredComments = comments.filter((comment) => visible(comment) && sameId(comment.user_id, userId) && postsById.has(String(comment.post_id))).map((comment) => ({
    id: comment.id, type: 'comment', post_id: comment.post_id,
    title: postsById.get(String(comment.post_id)).title,
    text: comment.body || '', created_at: comment.created_at,
  }))
  return [...authoredPosts, ...authoredComments]
    .sort((left, right) => String(right.created_at || '').localeCompare(String(left.created_at || '')))
    .slice(0, 10)
}
