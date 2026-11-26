import { describe, expect, test } from 'vitest'
import { accountStatusMessage } from '../src/utils/accountStatus.js'

describe('account status notices', () => {
  test('explains a ban when login is denied', () => {
    expect(accountStatusMessage('banned')).toBe('Your account has been banned. You cannot log in.')
  })

  test('keeps other account states distinct from a ban', () => {
    expect(accountStatusMessage('suspended')).toBe('Your account is suspended.')
    expect(accountStatusMessage(null)).toBe('Account profile is unavailable.')
  })
})
