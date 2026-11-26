import { describe, expect, test } from 'vitest'
import { summarizeSpending } from '../src/api/spendingReport'

describe('spending report', () => {
  const expenses = [
    { id: 1, expense_date: '2026-10-01', amount: 40, type: 'game', game_id: 5, regret_rating: 1 },
    { id: 2, expense_date: '2026-10-20', amount: 20, type: 'game', game_id: 5, regret_rating: 5 },
    { id: 3, expense_date: '2026-11-02', amount: 30, type: 'dlc', custom_game_title: 'Other', regret_rating: 4 },
  ]

  test('filters dates and groups spending by month, game, and expense category', () => {
    const report = summarizeSpending({ expenses, budgets: [{ month: '2026-10', amount: 100 }], wishlists: [{ status: 'wishlist', target_price: 25 }], games: [{ id: 5, title: 'Test Game' }], start: '2026-10-01', end: '2026-10-31' })
    expect(report.total).toBe(60)
    expect(report.byMonth).toEqual([{ month: '2026-10', amount: 60, budget: 100 }])
    expect(report.byGame).toEqual([{ name: 'Test Game', amount: 60 }])
    expect(report.byCategory).toEqual([{ name: 'Game', amount: 60, averageRegret: 3, ratedCount: 2 }])
    expect(report.mostRegrettedCategory).toBe('Game')
    expect(report.wishlistTotal).toBe(25)
    expect(report.expenses).toHaveLength(2)
  })

  test('ignores unrated expenses for regret and keeps months with budgets but no spending', () => {
    const report = summarizeSpending({ expenses: [{ expense_date: '2026-11-01', amount: 10, type: 'game', regret_rating: null }], budgets: [{ month: '2026-11', amount: 50 }], wishlists: [], games: [], start: '2026-11-01', end: '2026-11-30' })
    expect(report.mostRegrettedCategory).toBeNull()
    expect(report.byMonth[0]).toEqual({ month: '2026-11', amount: 10, budget: 50 })
  })
})
