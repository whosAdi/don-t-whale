import { describe, expect, test } from 'vitest'
import { needsProfileSetup } from '../src/utils/profileSetup'

describe('Google profile setup', () => {
  test('requires setup only for accounts explicitly marked incomplete', () => {
    expect(needsProfileSetup({ profile_completed: false })).toBe(true)
    expect(needsProfileSetup({ profile_completed: true })).toBe(false)
    expect(needsProfileSetup({ profile_completed: true, onboarding_complete: false })).toBe(false)
    expect(needsProfileSetup({ onboarding_complete: false })).toBe(true)
    expect(needsProfileSetup({ onboarding_complete: true })).toBe(false)
    expect(needsProfileSetup({ username: 'Existing player' })).toBe(false)
    expect(needsProfileSetup(null)).toBe(false)
  })
})
