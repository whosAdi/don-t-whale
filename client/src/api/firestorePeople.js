import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth'
import {
  account, all, firebaseAuth, firestore, matching, modify, newest, profileAccount,
  one, ref, sameId, setDoc, writeBatch,
} from './firestoreStore'
import { notificationSummary } from './firestoreNotices'
import { buildProfileActivity } from '../utils/profileActivity'
import { canUseApp, isSuspended } from '../utils/suspension'
import { needsProfileSetup } from '../utils/profileSetup'

const invalid = (message) => { throw new Error(message) }

export async function ownProfile() {
  return { user: await profileAccount() }
}

export async function publicProfile(username) {
  const profiles = await all('public_profiles')
  const profile = profiles.find((item) => canUseApp(item) && item.username?.toLowerCase() === username.toLowerCase())
  if (!profile) invalid('User not found')
  return { user: profile }
}

export async function publicProfileActivity(username) {
  if (!firebaseAuth?.currentUser) invalid('Sign in to see activity')
  const { user } = await publicProfile(username)
  const [posts, comments] = await Promise.all([
    matching('posts', 'is_hidden', 0), matching('comments', 'is_hidden', 0),
  ])
  return { activities: buildProfileActivity(user.id, posts, comments) }
}

export async function updateOwnProfile(body) {
  const user = await profileAccount()
  const fields = Object.fromEntries(['username', 'bio', 'preferred_platform']
    .filter((field) => body[field] !== undefined).map((field) => [field, body[field]]))
  if (!Object.keys(fields).length) invalid('Provide at least one profile field to update')
  if (fields.username && fields.username !== user.username) {
    if (isSuspended(user)) invalid('Display name can be changed when your suspension ends')
    const name = fields.username.trim()
    if (name.length < 3 || name.length > 30) invalid('Username must be 3-30 characters')
    const profiles = await all('public_profiles')
    if (profiles.some((profile) => !sameId(profile.id, user.id) && profile.username?.toLowerCase() === name.toLowerCase())) {
      invalid('That username is already in use')
    }
    fields.username = name
  }
  const batch = writeBatch(firestore)
  const privateFields = needsProfileSetup(user)
    ? { ...fields, profile_completed: true, ...(user.onboarding_complete === false ? { onboarding_complete: true } : {}) }
    : fields
  batch.update(ref('users', firebaseAuth.currentUser.uid), privateFields)
  batch.update(ref('public_profiles', firebaseAuth.currentUser.uid), fields)
  await batch.commit()
  return { user: { ...user, ...privateFields } }
}

export async function updateOwnAvatar(formData) {
  const file = formData.get('avatar')
  if (!(file instanceof File)) invalid('Choose an avatar image')
  if (file.size > 500 * 1024) invalid('Avatar must be 500 KiB or smaller')
  if (!['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) invalid('Avatar must be a JPEG, PNG, GIF, or WebP image')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const jpeg = file.type === 'image/jpeg' && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  const png = file.type === 'image/png' && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value)
  const gif = file.type === 'image/gif' && String.fromCharCode(...bytes.slice(0, 4)) === 'GIF8'
  const webp = file.type === 'image/webp' && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  if (!(jpeg || png || gif || webp)) invalid('Avatar file does not match its image type')
  const avatar = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Unable to read avatar'))
    reader.readAsDataURL(file)
  })
  const batch = writeBatch(firestore)
  batch.update(ref('users', firebaseAuth.currentUser.uid), { avatar })
  batch.update(ref('public_profiles', firebaseAuth.currentUser.uid), { avatar })
  await batch.commit()
  return { avatar }
}

export async function changeOwnPassword(body) {
  const current = firebaseAuth.currentUser
  if (!current?.email) invalid('Please log in again')
  if (String(body.newPassword || '').length < 8) invalid('New password must be at least 8 characters')
  await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, body.currentPassword))
  await updatePassword(current, body.newPassword)
  return null
}

export async function notifications() {
  const user = await account()
  const [posts, comments, profiles, summary] = await Promise.all([
    matching('posts', 'is_hidden', 0), matching('comments', 'is_hidden', 0), all('public_profiles'), notificationSummary(),
  ])
  const myPosts = posts.filter((post) => sameId(post.user_id, user.id))
  const replies = comments.filter((comment) =>
    !comment.is_hidden && !sameId(comment.user_id, user.id) && !summary.notices.some((notice) => notice.type === 'reply' && sameId(notice.target_id, comment.id)) &&
    myPosts.some((post) => sameId(post.id, comment.post_id))
  ).sort(newest).slice(0, 30).map((comment) => ({
    id: comment.id, post_id: comment.post_id, created_at: comment.created_at,
    post_title: myPosts.find((post) => sameId(post.id, comment.post_id))?.title,
    author: profiles.find((profile) => sameId(profile.id, comment.user_id))?.username,
  }))
  return { replies, notices: summary.notices.map((item) => ({ ...item, body: item.message })), unreadCount: summary.unreadCount }
}

export async function markNoticeRead(id) {
  const user = await account()
  const notice = await one('notifications', id)
  if (!notice || !sameId(notice.user_id, user.id)) invalid('Notification not found')
  await modify('notifications', id, { is_read: 1 })
  return { id: notice.id }
}

export async function submitReport(body) {
  const user = await account()
  const type = body.target_type
  const reason = String(body.reason || '').trim()
  if (!['post', 'comment'].includes(type) || !body.target_id || reason.length < 3 || reason.length > 500) {
    invalid('Choose content and provide a reason (3–500 characters)')
  }
  const target = await one(type === 'post' ? 'posts' : 'comments', body.target_id)
  if (!target || target.is_hidden) invalid('Content not found')
  if (sameId(target.user_id, user.id)) invalid('You cannot report your own content')
  const existing = await ownReports(user.id)
  if (existing.some((item) => item.target_type === type && sameId(item.target_id, body.target_id))) {
    invalid('You have already reported this content')
  }
  const id = `${type}:${target.id}:${user.id}`
  const report = {
    id,
    reporter_id: user.id, target_type: type, target_id: target.id,
    reason, status: 'pending', reviewed_by: null, created_at: new Date().toISOString(),
  }
  await setDoc(ref('reports', id), report)
  return { id: report.id }
}

async function ownReports(userId) {
  return matching('reports', 'reporter_id', userId)
}
