import { generateKeyPairSync, createSign } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { verifyFirebaseToken } from '../server/firebaseAuth.js'

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const publicPem = publicKey.export({ type: 'spki', format: 'pem' })
const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

function signedToken(overrides = {}) {
  const now = Math.floor(Date.now() / 1000)
  const data = `${encode({ alg: 'RS256', kid: 'test-cert' })}.${encode({ aud: 'demo-project', iss: 'https://securetoken.google.com/demo-project', sub: 'member', exp: now + 3600, iat: now, auth_time: now, ...overrides })}`
  const signer = createSign('RSA-SHA256')
  signer.update(data)
  signer.end()
  return `${data}.${signer.sign(privateKey).toString('base64url')}`
}

const fetchImpl = async () => ({ ok: true, json: async () => ({ 'test-cert': publicPem }), headers: { get: () => 'max-age=60' } })

describe('Firebase token verification for Gemini requests', () => {
  test('accepts a signed token for this Firebase project', async () => {
    expect(await verifyFirebaseToken(signedToken(), { projectId: 'demo-project', fetchImpl })).toBe('member')
  })

  test('rejects a token signed for another project', async () => {
    await expect(verifyFirebaseToken(signedToken({ aud: 'other-project' }), { projectId: 'demo-project', fetchImpl })).rejects.toThrow('Invalid')
  })

  test('rejects a tampered token', async () => {
    const token = signedToken()
    const parts = token.split('.')
    parts[1] = encode({ aud: 'demo-project', sub: 'attacker' })
    await expect(verifyFirebaseToken(parts.join('.'), { projectId: 'demo-project', fetchImpl })).rejects.toThrow('Invalid')
  })
})
