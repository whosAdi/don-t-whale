import { describe, expect, test } from 'vitest'
import { platformAnalytics } from '../src/api/platformAnalytics'

describe('platform analytics', () => {
  test('filters dates and groups spending across games, types, and months', () => {
    const users = [{ id: 1, created_at: '2026-01-04' }, { id: 2, created_at: '2026-02-04' }]
    const games = [{ id: 10, title: 'Alpha' }]
    const posts = [{ id: 1, game_id: 10, created_at: '2026-02-02' }]
    const expenses = [
      { amount: 20, game_id: 10, type: 'game', expense_date: '2026-01-20' },
      { amount: 30, game_id: 10, type: 'dlc', expense_date: '2026-02-20' },
      { amount: 5, custom_game_title: 'Beta', type: 'game', expense_date: '2026-02-21' },
    ]
    const result = platformAnalytics({ users, games, posts, expenses, start: '2026-02-01', end: '2026-02-28' })
    expect(result.spending).toBe(35)
    expect(result.byMonth).toEqual([{ month: '2026-02', amount: 35 }])
    expect(result.byGame).toEqual([{ name: 'Alpha', amount: 30 }, { name: 'Beta', amount: 5 }])
    expect(result.byCategory).toEqual([{ name: 'DLC', amount: 30 }, { name: 'Game', amount: 5 }])
    expect(result.games).toEqual([{ title: 'Alpha', posts: 1 }])
    expect(result.growth).toEqual([{ month: '2026-02', total: 1 }])
  })
})
