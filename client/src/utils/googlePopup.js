function googleError(message, code) {
  const error = new Error(message)
  error.code = code
  return error
}

export function openGooglePopup(intent, browser = window) {
  if (!['signin', 'signup'].includes(intent)) {
    return Promise.reject(googleError('Invalid Google authentication request.', 'auth/invalid-intent'))
  }
  const bytes = new Uint8Array(24)
  globalThis.crypto.getRandomValues(bytes)
  const nonce = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  const url = new URL('/api/auth/google/start', browser.location.origin)
  url.searchParams.set('intent', intent)
  url.searchParams.set('nonce', nonce)
  const popup = browser.open(url.toString(), 'dont-whale-google', 'popup,width=520,height=640')
  if (!popup) return Promise.reject(googleError('Your browser blocked the Google sign-in window. Allow pop-ups and try again.', 'auth/popup-blocked'))
  popup.focus?.()

  return new Promise((resolve, reject) => {
    let finished = false
    const cleanup = () => {
      finished = true
      browser.removeEventListener('message', onMessage)
      clearInterval(closedTimer)
      clearTimeout(timeout)
      popup.close?.()
    }
    const onMessage = (event) => {
      if (event.origin !== browser.location.origin || event.source !== popup) return
      const data = event.data
      if (data?.type !== 'dont-whale-google-auth' || data.intent !== intent || data.nonce !== nonce) return
      cleanup()
      if (data.error) reject(googleError(data.error, data.code || 'auth/google-failed'))
      else if (typeof data.token === 'string' && data.token) resolve(data.token)
      else reject(googleError('Google did not complete authentication.', 'auth/google-failed'))
    }
    browser.addEventListener('message', onMessage)
    const closedTimer = setInterval(() => {
      if (!finished && popup.closed) {
        cleanup()
        reject(googleError('Google sign-in was canceled.', 'auth/popup-closed-by-user'))
        return
      }
      try {
        const current = new URL(popup.location.href)
        const page = popup.document
        if (current.origin === browser.location.origin && current.pathname.startsWith('/api/auth/google/') &&
          page.readyState === 'complete' && /page not found|requested url was not found/i.test(page.body?.textContent || '')) {
          cleanup()
          reject(googleError('Google authentication is not available on this server. Start the Functions emulator or deploy the Google auth function.', 'auth/google-endpoint-missing'))
        }
      } catch {
        // The Google consent page is cross-origin, so its contents are inaccessible.
      }
    }, 250)
    const timeout = setTimeout(() => {
      if (!finished) {
        cleanup()
        reject(googleError('Google sign-in timed out. Please try again.', 'auth/google-timeout'))
      }
    }, 120000)
  })
}
