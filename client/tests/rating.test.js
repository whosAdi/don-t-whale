import { describe, expect, test } from 'vitest'
import { ratingFromRegret, regretFromRating } from '../src/utils/rating.js'

describe('purchase rating', () => {
  test('shows low regret as a high rating and saves a high rating as low regret', () => {
    expect(ratingFromRegret(1)).toBe(5)
    expect(ratingFromRegret(5)).toBe(1)
    expect(regretFromRating('5')).toBe(1)
    expect(regretFromRating('1')).toBe(5)
  })

  test('keeps unrated purchases empty', () => {
    expect(ratingFromRegret(null)).toBe('')
    expect(regretFromRating('')).toBeNull()
  })
})
