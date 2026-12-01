import { createVerify } from 'node:crypto'

const certificatesUrl = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
let certificates = null
let certificatesExpireAt = 0

export async function verifyFirebaseToken(token, { projectId = process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID, fetchImpl = fetch } = {}) {
  if (!projectId || typeof token !== 'string' || token.length > 8192) throw new Error('Invalid sign-in token')
  const parts = token.split('.')
  if (parts.length !== 3) throw new Error('Invalid sign-in token')
  let header, claims
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString())
    claims = JSON.parse(Buffer.from(parts[1], 'base64url').toString())
  } catch { throw new Error('Invalid sign-in token') }
  if (header.alg !== 'RS256' || !header.kid) throw new Error('Invalid sign-in token')
  if (!certificates || Date.now() >= certificatesExpireAt) {
    const response = await fetchImpl(certificatesUrl)
    if (!response.ok) throw new Error('Token verification unavailable')
    certificates = await response.json()
    const maxAge = Number(response.headers.get('cache-control')?.match(/max-age=(\d+)/)?.[1] || 300)
    certificatesExpireAt = Date.now() + maxAge * 1000
  }
  const certificate = certificates[header.kid]
  const verifier = createVerify('RSA-SHA256')
  verifier.update(`${parts[0]}.${parts[1]}`)
  verifier.end()
  if (!certificate || !verifier.verify(certificate, Buffer.from(parts[2], 'base64url'))) throw new Error('Invalid sign-in token')
  const now = Math.floor(Date.now() / 1000)
  if (claims.aud !== projectId || claims.iss !== `https://securetoken.google.com/${projectId}` ||
      typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 128 ||
      !Number.isInteger(claims.exp) || claims.exp <= now ||
      !Number.isInteger(claims.iat) || claims.iat > now ||
      !Number.isInteger(claims.auth_time) || claims.auth_time > now) throw new Error('Invalid sign-in token')
  return claims.sub
}
