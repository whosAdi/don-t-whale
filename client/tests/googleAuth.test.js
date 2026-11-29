import { describe, expect, test } from 'vitest'
import { googleUsername } from '../src/utils/googleAuth'

describe('Google account profile names', () => {
  test('gives people with the same Google name distinct short usernames', () => {
    const first = googleUsername('Alex Player', 'alex@example.com', 'uid1234567890')
    const second = googleUsername('Alex Player', 'alex2@example.com', 'uid9876543210')
    expect(first).not.toBe(second)
    expect(first.length).toBeGreaterThanOrEqual(3)
    expect(first.length).toBeLessThanOrEqual(30)
    expect(first).toMatch(/^Alex-Player-/)
  })

  test('uses the email name when the Google display name has no letters', () => {
    expect(googleUsername('😀', 'gamer@example.com', 'uid1234567890')).toMatch(/^gamer-/)
  })
})
