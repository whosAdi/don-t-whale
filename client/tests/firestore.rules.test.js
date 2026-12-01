import { before, beforeEach, after, test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, query, setDoc, Timestamp, updateDoc, where, writeBatch } from 'firebase/firestore'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
let env

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-dont-whale',
    firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync(resolve(root, 'firestore.rules'), 'utf8') },
  })
})

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await Promise.all([
      setDoc(doc(db, 'users', '1'), { id: 1, username: 'admin', email: 'a@example.com', role: 'admin', status: 'active' }),
      setDoc(doc(db, 'users', '2'), { id: 2, username: 'member', email: 'b@example.com', role: 'user', status: 'active' }),
      setDoc(doc(db, 'users', '3'), { id: 3, username: 'banned', email: 'c@example.com', role: 'user', status: 'suspended' }),
      setDoc(doc(db, 'users', '4'), { id: 4, username: 'moderator', email: 'd@example.com', role: 'moderator', status: 'active' }),
      setDoc(doc(db, 'public_profiles', '2'), { id: 2, username: 'member', status: 'active' }),
      setDoc(doc(db, 'expenses', '10'), { id: 10, user_id: 2, amount: 25, title: 'Game', type: 'game', expense_date: '2026-11-25' }),
      setDoc(doc(db, 'expenses', '11'), { id: 11, user_id: 1, amount: 50, title: 'Other', type: 'game', expense_date: '2026-11-25' }),
      setDoc(doc(db, 'posts', '12'), { id: 12, user_id: 2, title: 'Post', body: 'Hello', type: 'discussion', is_hidden: 0, is_pinned: 0, is_locked: 0 }),
    ])
  })
})

after(async () => { if (env) await env.cleanup() })

const db = (uid, email) => env.authenticatedContext(uid, { email }).firestore()

test('private expenses require an owner or staff account', async () => {
  const member = db('2', 'b@example.com')
  await assertSucceeds(getDoc(doc(member, 'expenses', '10')))
  await assertFails(getDoc(doc(member, 'expenses', '11')))
  await assertSucceeds(getDocs(query(collection(member, 'expenses'), where('user_id', '==', 2))))
  await assertFails(getDocs(collection(member, 'expenses')))
  await assertSucceeds(getDoc(doc(db('1', 'a@example.com'), 'expenses', '10')))
})

test('a member cannot change their role or another person’s spending', async () => {
  const member = db('2', 'b@example.com')
  await assertFails(updateDoc(doc(member, 'users', '2'), { role: 'admin' }))
  await assertFails(updateDoc(doc(member, 'expenses', '11'), { amount: 1 }))
  await assertSucceeds(updateDoc(doc(member, 'expenses', '10'), { amount: 26 }))
})

test('moderators cannot promote accounts, admins can suspend them', async () => {
  await assertFails(updateDoc(doc(db('4', 'd@example.com'), 'users', '2'), { role: 'admin' }))
  await assertFails(updateDoc(doc(db('1', 'a@example.com'), 'users', '2'), { status: 'suspended' }))
  await assertSucceeds(updateDoc(doc(db('1', 'a@example.com'), 'users', '2'), {
    status: 'suspended', suspended_until: Timestamp.fromMillis(Date.now() + 86400000),
  }))
})

test('staff can set a timed suspension on both account and public profile', async () => {
  const admin = db('1', 'a@example.com')
  const until = Timestamp.fromMillis(Date.now() + 86400000)
  const batch = writeBatch(admin)
  batch.update(doc(admin, 'users', '2'), { status: 'suspended', suspended_until: until })
  batch.update(doc(admin, 'public_profiles', '2'), { status: 'suspended', suspended_until: until })
  await assertSucceeds(batch.commit())
  const member = db('2', 'b@example.com')
  await assertFails(getDoc(doc(member, 'posts', '12')))
  await assertSucceeds(updateDoc(doc(member, 'public_profiles', '2'), { bio: 'Updated' }))
})

test('a suspended account can use only its own profile while its timer runs', async () => {
  const suspended = db('3', 'c@example.com')
  await assertSucceeds(getDoc(doc(suspended, 'users', '3')))
  await assertSucceeds(updateDoc(doc(suspended, 'users', '3'), { bio: 'Still here' }))
  await assertFails(updateDoc(doc(suspended, 'users', '3'), { status: 'active' }))
  await assertFails(getDoc(doc(suspended, 'public_profiles', '2')))
  await assertFails(getDocs(collection(suspended, 'public_profiles')))
  await assertFails(getDoc(doc(db('3', 'c@example.com'), 'expenses', '10')))
  await assertFails(getDoc(doc(db('3', 'c@example.com'), 'posts', '12')))
})

test('an expired suspension restores app access without a background job', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'users', '3'), {
      suspended_until: Timestamp.fromMillis(Date.now() - 1000),
    })
  })
  await assertSucceeds(getDoc(doc(db('3', 'c@example.com'), 'posts', '12')))
})

test('users cannot pin their own posts, but can edit their text', async () => {
  const member = db('2', 'b@example.com')
  await assertFails(updateDoc(doc(member, 'posts', '12'), { is_pinned: 1 }))
  await assertSucceeds(updateDoc(doc(member, 'posts', '12'), { body: 'Updated' }))
})

test('staff can delete reported posts and comments while members cannot delete others content', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'comments', '30'), { id: 30, post_id: 12, user_id: 2, body: 'Comment', is_hidden: 0 })
  })
  const moderator = db('4', 'd@example.com')
  const other = db('3', 'c@example.com')
  await assertFails(deleteDoc(doc(other, 'posts', '12')))
  await assertSucceeds(deleteDoc(doc(moderator, 'comments', '30')))
  await assertSucceeds(deleteDoc(doc(moderator, 'posts', '12')))
})

test('public profile is readable without login, private account is not', async () => {
  const anonymous = env.unauthenticatedContext().firestore()
  const profile = await assertSucceeds(getDoc(doc(anonymous, 'public_profiles', '2')))
  assert.equal(profile.data().username, 'member')
  await assertFails(getDoc(doc(anonymous, 'users', '2')))
})

test('members can follow another active member but cannot follow themselves or edit someone else’s follow', async () => {
  const member = db('2', 'b@example.com')
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'public_profiles', '1'), { id: 1, username: 'admin', status: 'active' })
  })
  const follow = { follower_id: '2', following_id: '1', created_at: '2026-12-02 10:00:00' }
  await assertSucceeds(setDoc(doc(member, 'follows', '2:1'), follow))
  await assertSucceeds(getDocs(query(collection(member, 'follows'), where('follower_id', '==', '2'))))
  await assertFails(setDoc(doc(member, 'follows', '2:2'), { ...follow, following_id: '2' }))
  await assertFails(setDoc(doc(member, 'follows', '1:2'), { ...follow, follower_id: '1', following_id: '2' }))
  await assertFails(deleteDoc(doc(db('4', 'd@example.com'), 'follows', '2:1')))
  await assertSucceeds(deleteDoc(doc(member, 'follows', '2:1')))
})

test('only message participants can read a conversation and only the sender can write to it', async () => {
  const member = db('2', 'b@example.com')
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'public_profiles', '1'), { id: 1, username: 'admin', status: 'active' })
  })
  const message = { sender_id: '2', recipient_id: '1', participants: ['1', '2'], body: 'Hello', created_at: '2026-12-02 10:00:00' }
  await assertSucceeds(setDoc(doc(member, 'direct_messages', 'message-1'), message))
  await assertSucceeds(getDoc(doc(db('1', 'a@example.com'), 'direct_messages', 'message-1')))
  await assertSucceeds(getDocs(query(collection(member, 'direct_messages'), where('participants', 'array-contains', '2'))))
  await assertFails(getDoc(doc(db('4', 'd@example.com'), 'direct_messages', 'message-1')))
  await assertFails(getDocs(collection(member, 'direct_messages')))
  await assertFails(setDoc(doc(member, 'direct_messages', 'message-2'), { ...message, sender_id: '1' }))
  await assertFails(setDoc(doc(member, 'direct_messages', 'message-3'), { ...message, participants: ['2', '4'] }))
  await assertFails(setDoc(doc(member, 'direct_messages', 'message-4'), { ...message, body: '' }))
  await assertFails(updateDoc(doc(member, 'direct_messages', 'message-1'), { body: 'Changed' }))
})

test('new users can create their own profile without assigning a staff role', async () => {
  const newcomer = db('new-uid', 'new@example.com')
  await assertFails(setDoc(doc(newcomer, 'users', 'new-uid'), {
    id: 'new-uid', username: 'new', email: 'new@example.com', role: 'admin', status: 'active',
  }))
  await assertSucceeds(setDoc(doc(newcomer, 'users', 'new-uid'), {
    id: 'new-uid', username: 'new', email: 'new@example.com', role: 'user', status: 'active',
  }))
  await assertSucceeds(setDoc(doc(newcomer, 'public_profiles', 'new-uid'), {
    id: 'new-uid', username: 'new', status: 'active',
  }))
})

test('a new Google user can complete profile setup only once', async () => {
  const newcomer = db('google-uid', 'google@example.com')
  await assertSucceeds(setDoc(doc(newcomer, 'users', 'google-uid'), {
    id: 'google-uid', username: 'Google player', email: 'google@example.com',
    role: 'user', status: 'active', onboarding_complete: false, profile_completed: false,
  }))
  await assertSucceeds(setDoc(doc(newcomer, 'public_profiles', 'google-uid'), {
    id: 'google-uid', username: 'Google player', status: 'active',
  }))
  await assertFails(updateDoc(doc(newcomer, 'users', 'google-uid'), {
    onboarding_complete: true, role: 'admin',
  }))
  const batch = writeBatch(newcomer)
  batch.update(doc(newcomer, 'users', 'google-uid'), {
    username: 'My gamer tag', onboarding_complete: true, profile_completed: true,
  })
  batch.update(doc(newcomer, 'public_profiles', 'google-uid'), {
    username: 'My gamer tag',
  })
  await assertSucceeds(batch.commit())
  await assertFails(updateDoc(doc(newcomer, 'users', 'google-uid'), {
    profile_completed: false,
  }))
})

test('members can list visible posts and comments', async () => {
  const member = db('2', 'b@example.com')
  await assertSucceeds(getDocs(query(collection(member, 'posts'), where('is_hidden', '==', 0))))
  await assertSucceeds(getDocs(query(collection(member, 'comments'), where('is_hidden', '==', 0))))
})

test('likes and votes require deterministic IDs for one action per user', async () => {
  const member = db('2', 'b@example.com')
  const like = { id: 'post:12:2', user_id: 2, target_type: 'post', target_id: 12 }
  await assertFails(setDoc(doc(member, 'likes', '999'), like))
  await assertSucceeds(setDoc(doc(member, 'likes', like.id), like))
  const vote = { id: '12:2', post_id: 12, user_id: 2, verdict: 'buy', reason: null }
  await assertFails(setDoc(doc(member, 'votes', '998'), vote))
  await assertSucceeds(setDoc(doc(member, 'votes', vote.id), vote))
})

test('reply notifications can only target the post author for the actor’s comment', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users', '5'), { id: 5, username: 'friend', email: 'friend@example.com', role: 'user', status: 'active' })
  })
  const commenter = db('5', 'friend@example.com')
  await assertSucceeds(setDoc(doc(commenter, 'comments', '20'), {
    id: 20, post_id: 12, user_id: 5, parent_id: null, body: 'Reply', is_hidden: 0,
  }))
  const notice = {
    id: 'reply:20', user_id: 2, actor_id: 5, type: 'reply', target_id: 20,
    post_id: 12, message: 'Someone replied', link: '/posts/12', is_read: 0,
    created_at: '2026-11-25 12:00:00',
  }
  await assertSucceeds(setDoc(doc(commenter, 'notifications', notice.id), notice))
  await assertFails(setDoc(doc(commenter, 'notifications', 'reply:21'), { ...notice, id: 'reply:21', target_id: 21 }))
  await assertFails(setDoc(doc(commenter, 'notifications', 'reply:22'), { ...notice, id: 'reply:22', user_id: 1, target_id: 20 }))
})

test('vote and budget notices require matching actions and deterministic IDs', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const store = context.firestore()
    await setDoc(doc(store, 'posts', '13'), { id: 13, user_id: 1, type: 'evaluation', title: 'Worth it?', is_hidden: 0, is_pinned: 0, is_locked: 0 })
  })
  const member = db('2', 'b@example.com')
  await assertSucceeds(setDoc(doc(member, 'votes', '13:2'), { id: '13:2', post_id: 13, user_id: 2, verdict: 'buy' }))
  const voteNotice = { id: 'vote:13:2', user_id: 1, actor_id: 2, type: 'vote', target_id: 13, post_id: 13, message: 'A vote', link: '/posts/13', is_read: 0, created_at: '2026-11-25 12:00:00' }
  await assertSucceeds(setDoc(doc(member, 'notifications', voteNotice.id), voteNotice))
  await assertFails(setDoc(doc(member, 'notifications', 'vote:13:3'), { ...voteNotice, id: 'vote:13:3' }))
  const budgetNotice = { id: 'budget:2:2026-11:80', user_id: 2, actor_id: 2, type: 'budget_warning', month: '2026-11', threshold: 80, message: 'Budget warning', link: '/budget', is_read: 0, created_at: '2026-11-25 12:00:00' }
  await assertSucceeds(setDoc(doc(member, 'notifications', budgetNotice.id), budgetNotice))
  await assertFails(setDoc(doc(member, 'notifications', 'budget:1:2026-11:80'), { ...budgetNotice, id: 'budget:1:2026-11:80', user_id: 1 }))
})

test('reports use one stable ID per reporter and target', async () => {
  const admin = db('1', 'a@example.com')
  const report = { id: 'post:12:1', reporter_id: 1, target_type: 'post', target_id: 12, reason: 'Spam', status: 'pending', reviewed_by: null }
  await assertSucceeds(setDoc(doc(admin, 'reports', report.id), report))
  await assertFails(setDoc(doc(admin, 'reports', 'other-id'), { ...report, id: 'other-id' }))
})
