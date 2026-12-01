const test = require('node:test')
const assert = require('node:assert/strict')
const { finishGoogleIdentity } = require('../src/googleAuth/finishGoogleIdentity')
const { encodeOAuthState, readOAuthState } = require('../src/googleAuth/oauthState')

const identity = { sub: 'google-123', email: 'player@example.com', email_verified: true, name: 'Player One', picture: 'https://example.com/photo.jpg' }

function store(account = null, authUser = null, googleAccount = null) {
  const calls = []
  return {
    calls,
    findAccountByEmail: async () => account,
    findAccountByGoogleId: async () => googleAccount,
    findAuthUserByEmail: async () => authUser,
    findAuthUserByUid: async () => authUser,
    createAccount: async (profile) => { calls.push(['create', profile]); return { ...profile, id: 'new-uid' } },
    updateGoogleId: async (uid, googleId) => { calls.push(['link', uid, googleId]) },
    updateEmail: async (uid, email) => { calls.push(['email', uid, email]) },
    mintToken: async (uid) => { calls.push(['token', uid]); return `token:${uid}` },
  }
}

test('Google sign in never creates an account or session for an unknown email', async () => {
  const records = store()
  const result = await finishGoogleIdentity({ intent: 'signin', identity, store: records })
  assert.deepEqual(result, { ok: false, code: 'account/signup-required', message: 'No account found for this Google email. Please sign up first.' })
  assert.deepEqual(records.calls, [])
})

test('Google sign up creates an incomplete profile from verified Google details', async () => {
  const records = store()
  const result = await finishGoogleIdentity({ intent: 'signup', identity, store: records })
  assert.equal(result.token, 'token:new-uid')
  assert.equal(records.calls[0][0], 'create')
  assert.equal(records.calls[0][1].google_id, identity.sub)
  assert.equal(records.calls[0][1].google_name, identity.name)
  assert.equal(records.calls[0][1].email, identity.email)
  assert.equal(records.calls[0][1].avatar, identity.picture)
  assert.equal(records.calls[0][1].profile_completed, false)
})

test('Google sign up rejects an existing account without creating a duplicate or session', async () => {
  const records = store({ id: 'existing-uid', email: identity.email, google_id: identity.sub, status: 'active' })
  const result = await finishGoogleIdentity({ intent: 'signup', identity, store: records })
  assert.deepEqual(result, { ok: false, code: 'account/already-exists', message: 'Account already exists, please sign in' })
  assert.deepEqual(records.calls, [])
})

test('Google sign in accepts an existing Google account', async () => {
  const records = store({ id: 'existing-uid', email: identity.email, google_id: identity.sub, status: 'active' }, { uid: 'existing-uid' })
  const result = await finishGoogleIdentity({ intent: 'signin', identity, store: records })
  assert.equal(result.token, 'token:existing-uid')
  assert.deepEqual(records.calls, [['token', 'existing-uid']])
})

test('Google sign in rejects a password account that has not linked Google', async () => {
  const records = store({ id: 'existing-uid', email: identity.email, status: 'active' }, { uid: 'existing-uid', providerData: [{ providerId: 'password' }] })
  const result = await finishGoogleIdentity({ intent: 'signin', identity, store: records })
  assert.equal(result.code, 'account/different-method')
  assert.deepEqual(records.calls, [])
})

test('Google sign in recognizes a legacy linked Google account and records its Google ID', async () => {
  const records = store({ id: 'legacy-uid', email: identity.email, status: 'active' }, { uid: 'legacy-uid', providerData: [{ providerId: 'google.com', uid: identity.sub }] })
  const result = await finishGoogleIdentity({ intent: 'signin', identity, store: records })
  assert.equal(result.token, 'token:legacy-uid')
  assert.deepEqual(records.calls, [['link', 'legacy-uid', identity.sub], ['token', 'legacy-uid']])
})

test('Google sign up rejects an email already reserved by another authentication method', async () => {
  const records = store(null, { uid: 'password-uid', providerData: [{ providerId: 'password' }] })
  const result = await finishGoogleIdentity({ intent: 'signup', identity, store: records })
  assert.equal(result.code, 'account/already-exists')
  assert.deepEqual(records.calls, [])
})

test('a changed Google email cannot create a second account for the same Google ID', async () => {
  const linked = { id: 'existing-uid', email: 'old@example.com', google_id: identity.sub, status: 'active' }
  const records = store(null, { uid: 'existing-uid' }, linked)
  records.findAuthUserByEmail = async () => null
  const result = await finishGoogleIdentity({ intent: 'signup', identity, store: records })
  assert.equal(result.code, 'account/already-exists')
  assert.deepEqual(records.calls, [])
})

test('Google sign in keeps the same account when its verified Google email changes', async () => {
  const linked = { id: 'existing-uid', email: 'old@example.com', google_id: identity.sub, status: 'active' }
  const records = store(null, { uid: 'existing-uid' }, linked)
  records.findAuthUserByEmail = async () => null
  const result = await finishGoogleIdentity({ intent: 'signin', identity, store: records })
  assert.equal(result.token, 'token:existing-uid')
  assert.deepEqual(records.calls, [['email', 'existing-uid', identity.email], ['token', 'existing-uid']])
})

test('Google identity must have a verified email and a valid intent', async () => {
  const records = store()
  assert.equal((await finishGoogleIdentity({ intent: 'signin', identity: { ...identity, email_verified: false }, store: records })).code, 'auth/unverified-email')
  assert.equal((await finishGoogleIdentity({ intent: 'other', identity, store: records })).code, 'auth/invalid-intent')
  assert.deepEqual(records.calls, [])
})

test('OAuth callback accepts only the original state and intent before expiry', () => {
  const saved = { state: 'unguessable-state', intent: 'signup', nonce: 'browser-nonce', created: 1000 }
  const cookie = encodeOAuthState(saved)
  assert.deepEqual(readOAuthState(cookie, 'unguessable-state', 1000 + 299999), saved)
  assert.equal(readOAuthState(cookie, 'different-state', 1001), null)
  assert.equal(readOAuthState(cookie, 'unguessable-state', 1000 + 300001), null)
  assert.equal(readOAuthState(encodeOAuthState({ ...saved, intent: 'other' }), saved.state, 1001), null)
})
