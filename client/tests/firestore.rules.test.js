import { before, beforeEach, after, test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'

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
  await assertSucceeds(updateDoc(doc(db('1', 'a@example.com'), 'users', '2'), { status: 'suspended' }))
})

test('a suspended account loses access even with an existing token', async () => {
  await assertFails(getDoc(doc(db('3', 'c@example.com'), 'expenses', '10')))
  await assertFails(getDoc(doc(db('3', 'c@example.com'), 'posts', '12')))
})

test('users cannot pin their own posts, but can edit their text', async () => {
  const member = db('2', 'b@example.com')
  await assertFails(updateDoc(doc(member, 'posts', '12'), { is_pinned: 1 }))
  await assertSucceeds(updateDoc(doc(member, 'posts', '12'), { body: 'Updated' }))
})

test('public profile is readable without login, private account is not', async () => {
  const anonymous = env.unauthenticatedContext().firestore()
  const profile = await assertSucceeds(getDoc(doc(anonymous, 'public_profiles', '2')))
  assert.equal(profile.data().username, 'member')
  await assertFails(getDoc(doc(anonymous, 'users', '2')))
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
