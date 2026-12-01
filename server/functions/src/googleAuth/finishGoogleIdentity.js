function usernameFor(identity) {
  const base = String(identity.name || identity.email.split('@')[0])
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'Player'
  return `${base.slice(0, 19)}-${identity.sub.slice(0, 10)}`
}

const denied = (code, message) => ({ ok: false, code, message })

async function finishGoogleIdentity({ intent, identity, store }) {
  if (!['signin', 'signup'].includes(intent)) return denied('auth/invalid-intent', 'Invalid Google authentication request.')
  if (!identity?.sub || !identity?.email || identity.email_verified !== true) {
    return denied('auth/unverified-email', 'Google did not provide a verified email address.')
  }

  const email = identity.email.trim().toLowerCase()
  const googleAccount = await store.findAccountByGoogleId(identity.sub)
  const account = googleAccount || await store.findAccountByEmail(email)
  const authUserForEmail = await store.findAuthUserByEmail(email)
  const authUser = googleAccount ? await store.findAuthUserByUid(googleAccount.id) : authUserForEmail

  if (intent === 'signup') {
    if (account || authUserForEmail) return denied('account/already-exists', 'Account already exists, please sign in')
    const created = await store.createAccount({
      username: usernameFor(identity),
      email,
      avatar: identity.picture || null,
      google_id: identity.sub,
      google_name: identity.name || null,
      role: 'user',
      status: 'active',
      bio: null,
      preferred_platform: null,
      profile_completed: false,
      onboarding_complete: false,
      created_at: new Date().toISOString(),
    })
    return { ok: true, token: await store.mintToken(created.id), uid: created.id, created: true }
  }

  if (!account) return denied('account/signup-required', 'No account found for this Google email. Please sign up first.')
  if (!['active', 'suspended'].includes(account.status)) return denied('account/unavailable', 'Your account is unavailable.')
  if (!authUser || authUser.uid !== account.id) return denied('account/different-method', 'This email uses another sign-in method. Please sign in with your password.')
  if (authUserForEmail && authUserForEmail.uid !== account.id) return denied('account/different-method', 'This Google email is already used by another account.')
  if (account.google_id !== identity.sub) {
    const linkedGoogle = authUser.providerData?.some((provider) => provider.providerId === 'google.com' && provider.uid === identity.sub)
    if (account.google_id || !linkedGoogle) {
      return denied('account/different-method', 'This email uses another sign-in method. Please sign in with your password.')
    }
    await store.updateGoogleId(account.id, identity.sub)
  }
  if (account.email !== email) await store.updateEmail(account.id, email)
  return { ok: true, token: await store.mintToken(account.id), uid: account.id, created: false }
}

module.exports = { finishGoogleIdentity }
