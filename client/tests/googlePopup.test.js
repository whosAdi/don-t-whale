import { describe, expect, test, vi } from 'vitest'
import { openGooglePopup } from '../src/utils/googlePopup'

function browser() {
  const listeners = new Map()
  const popup = { closed: false, close: vi.fn() }
  const fake = {
    location: { origin: 'https://dont-whale.example' },
    open: vi.fn(() => popup),
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: (name) => listeners.delete(name),
    emit: (event) => listeners.get('message')?.(event),
  }
  return { fake, popup }
}

describe('Google popup intent', () => {
  test('accepts only a response from the opened popup with matching intent and nonce', async () => {
    const { fake, popup } = browser()
    const result = openGooglePopup('signin', fake)
    const url = new URL(fake.open.mock.calls[0][0])
    const nonce = url.searchParams.get('nonce')
    expect(url.searchParams.get('intent')).toBe('signin')
    fake.emit({ origin: 'https://other.example', source: popup, data: { type: 'dont-whale-google-auth', intent: 'signin', nonce, token: 'bad' } })
    fake.emit({ origin: fake.location.origin, source: popup, data: { type: 'dont-whale-google-auth', intent: 'signup', nonce, token: 'bad' } })
    fake.emit({ origin: fake.location.origin, source: popup, data: { type: 'dont-whale-google-auth', intent: 'signin', nonce: 'wrong', token: 'bad' } })
    fake.emit({ origin: fake.location.origin, source: popup, data: { type: 'dont-whale-google-auth', intent: 'signin', nonce, token: 'good' } })
    await expect(result).resolves.toBe('good')
  })

  test('rejects a closed popup without creating a session', async () => {
    vi.useFakeTimers()
    try {
      const { fake, popup } = browser()
      const result = openGooglePopup('signup', fake)
      const assertion = expect(result).rejects.toMatchObject({ code: 'auth/popup-closed-by-user' })
      popup.closed = true
      await vi.advanceTimersByTimeAsync(500)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })

  test('reports a missing Google auth endpoint on the sign-in page', async () => {
    vi.useFakeTimers()
    try {
      const { fake, popup } = browser()
      const result = openGooglePopup('signin', fake)
      const assertion = expect(result).rejects.toMatchObject({ code: 'auth/google-endpoint-missing' })
      popup.location = { href: `${fake.location.origin}/api/auth/google/start?intent=signin` }
      popup.document = { readyState: 'complete', body: { textContent: 'Page not found. The requested URL was not found on this server.' } }
      await vi.advanceTimersByTimeAsync(500)
      await assertion
    } finally {
      vi.useRealTimers()
    }
  })
})
