import { describe, expect, test } from 'vitest'
import { Timestamp } from 'firebase/firestore'
import { canUseApp, formatRemaining, isSuspended, suspensionEnd } from '../src/utils/suspension'

describe('timed account suspension', () => {
  const now = Date.parse('2026-11-28T00:00:00Z')

  test('limits an account until the end time and restores access at expiry', () => {
    const user = { status: 'suspended', suspended_until: Timestamp.fromMillis(now + 3600000) }
    expect(suspensionEnd(user)).toBe(now + 3600000)
    expect(isSuspended(user, now)).toBe(true)
    expect(canUseApp(user, now)).toBe(false)
    expect(isSuspended(user, now + 3600000)).toBe(false)
    expect(canUseApp(user, now + 3600000)).toBe(true)
  })

  test('keeps older suspensions restricted and bans unavailable', () => {
    expect(isSuspended({ status: 'suspended' }, now)).toBe(true)
    expect(canUseApp({ status: 'banned' }, now)).toBe(false)
    expect(formatRemaining(90061000)).toBe('1d 1h 1m')
  })
})
