import { account, now, own, ref, setDoc } from './firestoreStore'

const signalNotice = () => { if (typeof window !== 'undefined') window.dispatchEvent(new Event('dont-whale:notice')) }

export async function notifyReply(comment, post) {
  const actor = await account()
  if (String(post.user_id) === String(actor.id)) return
  const id = `reply:${comment.id}`
  await setDoc(ref('notifications', id), {
    id, user_id: post.user_id, actor_id: actor.id, type: 'reply',
    target_id: comment.id, post_id: post.id,
    message: `${actor.username} replied to your post “${post.title}”.`,
    link: `/posts/${post.id}`, is_read: 0, created_at: now(),
  })
  signalNotice()
}

export async function notifyVote(post) {
  const actor = await account()
  if (String(post.user_id) === String(actor.id)) return
  const id = `vote:${post.id}:${actor.id}`
  await setDoc(ref('notifications', id), {
    id, user_id: post.user_id, actor_id: actor.id, type: 'vote',
    target_id: post.id, post_id: post.id,
    message: `${actor.username} voted on your evaluation “${post.title}”.`,
    link: `/posts/${post.id}`, is_read: 0, created_at: now(),
  })
  signalNotice()
}

export async function notifyBudget(summary) {
  if (!summary || summary.budget == null || summary.percentUsed < 80) return
  const actor = await account()
  const threshold = summary.percentUsed >= 100 ? 100 : 80
  const id = `budget:${actor.id}:${summary.month}:${threshold}`
  if ((await own('notifications')).some((item) => item.id === id)) return
  await setDoc(ref('notifications', id), {
    id, user_id: actor.id, actor_id: actor.id, type: 'budget_warning',
    month: summary.month, threshold,
    message: threshold === 100 ? `You have reached your ${summary.month} budget.` : `You have used at least 80% of your ${summary.month} budget.`,
    link: '/budget', is_read: 0, created_at: now(),
  })
  signalNotice()
}

export async function notificationSummary() {
  const allNotices = await own('notifications')
  const unreadCount = allNotices.filter((item) => !item.is_read).length
  const notices = allNotices.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).slice(0, 30)
  return { notices, unreadCount }
}
