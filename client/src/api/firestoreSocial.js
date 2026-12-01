import { onSnapshot } from 'firebase/firestore'
import { account, all, collection, firebaseAuth, firestore, getDocs, matching, now, one, query, ref, remove, sameId, setDoc, where } from './firestoreStore'

const invalid = (message) => { throw new Error(message) }
const myUid = () => firebaseAuth?.currentUser?.uid

export async function listMembers() {
  const viewer = await account()
  const profiles = await all('public_profiles')
  return { members: profiles.filter((profile) => profile.status === 'active' && !sameId(profile.id, viewer.id)).sort((a, b) => a.username.localeCompare(b.username)) }
}

export async function followSummary(uid) {
  await account()
  const [followers, following, mine] = await Promise.all([
    matching('follows', 'following_id', String(uid)),
    matching('follows', 'follower_id', String(uid)),
    one('follows', `${myUid()}:${uid}`),
  ])
  return { followerCount: followers.length, followingCount: following.length, isFollowing: Boolean(mine) }
}

export async function followMember(uid) {
  await account()
  const target = String(uid)
  if (target === myUid()) invalid('You cannot follow yourself')
  const profile = await one('public_profiles', target)
  if (!profile || profile.status !== 'active') invalid('Member not found')
  await setDoc(ref('follows', `${myUid()}:${target}`), {
    follower_id: myUid(), following_id: target, created_at: now(),
  })
  return followSummary(target)
}

export async function unfollowMember(uid) {
  await account()
  await remove('follows', `${myUid()}:${uid}`)
  return followSummary(uid)
}

const messagesQuery = () => query(collection(firestore, 'direct_messages'), where('participants', 'array-contains', myUid()))
const messagesFromSnapshot = (snapshot) => snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() }))
  .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))

export async function listDirectMessages() {
  await account()
  return { messages: messagesFromSnapshot(await getDocs(messagesQuery())) }
}

export async function sendDirectMessage(body) {
  await account()
  const recipient = String(body?.recipient_id || '')
  const text = String(body?.body || '').trim()
  if (!recipient || recipient === myUid()) invalid('Choose another member')
  if (!text || text.length > 2000) invalid('Message must be 1–2000 characters')
  const profile = await one('public_profiles', recipient)
  if (!profile || profile.status !== 'active') invalid('Member not found')
  const id = crypto.randomUUID()
  const message = {
    sender_id: myUid(), recipient_id: recipient,
    participants: [myUid(), recipient].sort(), body: text, created_at: now(),
  }
  await setDoc(ref('direct_messages', id), message)
  return { message: { id, ...message } }
}

export function subscribeDirectMessages(onMessages, onError) {
  if (!myUid()) return () => {}
  return onSnapshot(messagesQuery(), (snapshot) => onMessages(messagesFromSnapshot(snapshot)), onError)
}
