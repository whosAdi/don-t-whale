const express = require('express')
const { randomBytes } = require('node:crypto')
const { OAuth2Client } = require('google-auth-library')
const { finishGoogleIdentity } = require('./finishGoogleIdentity')
const { encodeOAuthState, readOAuthState } = require('./oauthState')

const COOKIE = 'dw_google_oauth'

function cookieValue(header) {
  const pair = String(header || '').split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE}=`))
  if (!pair) return null
  try { return decodeURIComponent(pair.slice(COOKIE.length + 1)) }
  catch { return null }
}

function popupPage(res, appOrigin, payload) {
  const nonce = randomBytes(16).toString('base64url')
  const data = JSON.stringify({ type: 'dont-whale-google-auth', ...payload }).replace(/</g, '\\u003c')
  res.set('Cache-Control', 'no-store')
  res.set('Content-Security-Policy', `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'`)
  res.type('html').send(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><p>Returning to Don’t Whale…</p><script nonce="${nonce}">window.opener?.postMessage(${data}, ${JSON.stringify(appOrigin)})</script></body></html>`)
}

function accountStore(auth, db) {
  const authByEmail = new Map()
  async function findAuthUserByEmail(email) {
    if (!authByEmail.has(email)) {
      authByEmail.set(email, auth.getUserByEmail(email).catch((error) => {
        if (error.code === 'auth/user-not-found') return null
        throw error
      }))
    }
    return authByEmail.get(email)
  }
  return {
    findAuthUserByEmail,
    findAuthUserByUid: (uid) => auth.getUser(uid).catch((error) => {
      if (error.code === 'auth/user-not-found') return null
      throw error
    }),
    async findAccountByGoogleId(googleId) {
      const query = await db.collection('users').where('google_id', '==', googleId).limit(1).get()
      return query.empty ? null : query.docs[0].data()
    },
    async findAccountByEmail(email) {
      const existingAuth = await findAuthUserByEmail(email)
      if (existingAuth) {
        const snapshot = await db.collection('users').doc(existingAuth.uid).get()
        if (snapshot.exists) return snapshot.data()
      }
      const query = await db.collection('users').where('email', '==', email).limit(1).get()
      return query.empty ? null : query.docs[0].data()
    },
    async createAccount(profile) {
      const created = await auth.createUser({
        email: profile.email,
        emailVerified: true,
        displayName: profile.google_name || profile.username,
        ...(profile.avatar ? { photoURL: profile.avatar } : {}),
      })
      const account = { ...profile, id: created.uid }
      try {
        const batch = db.batch()
        batch.set(db.collection('users').doc(created.uid), account)
        batch.set(db.collection('public_profiles').doc(created.uid), {
          id: created.uid, username: account.username, avatar: account.avatar,
          bio: null, preferred_platform: null, status: 'active',
        })
        await batch.commit()
      } catch (error) {
        await auth.deleteUser(created.uid).catch(() => {})
        throw error
      }
      return account
    },
    updateGoogleId: (uid, googleId) => db.collection('users').doc(uid).update({ google_id: googleId }),
    async updateEmail(uid, email) {
      await auth.updateUser(uid, { email, emailVerified: true })
      await db.collection('users').doc(uid).update({ email })
    },
    mintToken: (uid) => auth.createCustomToken(uid),
  }
}

function googleAuthRoutes({ auth, db, getConfig }) {
  const router = express.Router()

  router.get('/api/auth/google/start', (req, res) => {
    const { clientId, clientSecret, redirectUri } = getConfig()
    const appOrigin = redirectUri ? new URL(redirectUri).origin : ''
    const intent = req.query.intent
    const nonce = req.query.nonce
    if (!['signin', 'signup'].includes(intent) || typeof nonce !== 'string' || !/^[A-Za-z0-9_-]{20,100}$/.test(nonce)) {
      return res.status(400).send('Invalid Google authentication request.')
    }
    if (!clientId || !clientSecret || !redirectUri) {
      let returnOrigin = appOrigin
      try { returnOrigin ||= new URL(req.get('referer')).origin } catch { /* No safe return page was supplied. */ }
      if (!returnOrigin) return res.status(503).send('Google authentication is not configured.')
      return popupPage(res, returnOrigin, { intent, nonce, error: 'Google authentication is not configured.' })
    }
    const state = randomBytes(32).toString('base64url')
    const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: appOrigin.startsWith('https:'), path: '/api/auth/google', maxAge: 300000 }
    res.cookie(COOKIE, encodeOAuthState({ state, intent, nonce, created: Date.now() }), cookieOptions)
    const oauth = new OAuth2Client(clientId, clientSecret, redirectUri)
    return res.redirect(oauth.generateAuthUrl({ scope: ['openid', 'email', 'profile'], state, prompt: 'select_account' }))
  })

  router.get('/api/auth/google/callback', async (req, res) => {
    const { clientId, clientSecret, redirectUri } = getConfig()
    const appOrigin = redirectUri ? new URL(redirectUri).origin : ''
    const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: appOrigin.startsWith('https:'), path: '/api/auth/google', maxAge: 300000 }
    const saved = readOAuthState(cookieValue(req.headers.cookie), req.query.state)
    res.clearCookie(COOKIE, cookieOptions)
    if (!saved) return res.status(400).send('This Google sign-in request expired or was invalid. Close this window and try again.')
    if (req.query.error) {
      return popupPage(res, appOrigin, { intent: saved.intent, nonce: saved.nonce, error: 'Google sign-in was canceled.' })
    }
    if (typeof req.query.code !== 'string') {
      return popupPage(res, appOrigin, { intent: saved.intent, nonce: saved.nonce, error: 'Google did not complete authentication.' })
    }
    try {
      const oauth = new OAuth2Client(clientId, clientSecret, redirectUri)
      const { tokens } = await oauth.getToken({ code: req.query.code, redirect_uri: redirectUri })
      if (!tokens.id_token) throw new Error('Missing Google ID token')
      const ticket = await oauth.verifyIdToken({ idToken: tokens.id_token, audience: clientId })
      const result = await finishGoogleIdentity({ intent: saved.intent, identity: ticket.getPayload(), store: accountStore(auth, db) })
      return popupPage(res, appOrigin, { intent: saved.intent, nonce: saved.nonce, ...(result.ok ? { token: result.token, created: result.created } : { error: result.message, code: result.code }) })
    } catch (error) {
      const message = error.code === 'auth/email-already-exists'
        ? 'Account already exists, please sign in'
        : 'Unable to complete Google authentication. Please try again.'
      return popupPage(res, appOrigin, { intent: saved.intent, nonce: saved.nonce, error: message })
    }
  })

  return router
}

module.exports = { googleAuthRoutes }
