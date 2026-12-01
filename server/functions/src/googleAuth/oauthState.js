const { timingSafeEqual } = require('node:crypto')

const MAX_AGE_MS = 5 * 60 * 1000

function encodeOAuthState(value) {
  return Buffer.from(JSON.stringify(value)).toString('base64url')
}

function readOAuthState(cookie, state, now = Date.now()) {
  try {
    const saved = JSON.parse(Buffer.from(cookie || '', 'base64url').toString('utf8'))
    if (!['signin', 'signup'].includes(saved.intent) || typeof saved.nonce !== 'string' || !saved.nonce) return null
    if (!Number.isFinite(saved.created) || saved.created > now || now - saved.created > MAX_AGE_MS) return null
    const expected = Buffer.from(saved.state || '')
    const received = Buffer.from(state || '')
    if (!expected.length || expected.length !== received.length || !timingSafeEqual(expected, received)) return null
    return saved
  } catch {
    return null
  }
}

module.exports = { encodeOAuthState, readOAuthState }
