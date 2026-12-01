import { describe, expect, test } from 'vitest'
import { buildCoachContext, parseCoachResponse } from '../src/utils/whaled'

const now = new Date('2026-11-28T12:00:00Z')

describe('Whaled coach', () => {
  test('summarizes the target, monthly budget, and recent expenses without sending records', () => {
    const context = buildCoachContext(
      { title: 'Game', target_price: 600 },
      [{ month: '2026-11', amount: 2000 }],
      [{ expense_date: '2026-11-20', amount: 500 }, { expense_date: '2026-10-01', amount: 999 }],
      now,
    )
    expect(context).toMatchObject({ targetPrice: 600, monthlyBudget: 2000, spentThisMonth: 500, remainingBudget: 1500, recentSpending: 500 })
    expect(JSON.stringify(context)).not.toContain('expense_date')
  })

  test('keeps missing budget and target price unknown', () => {
    expect(buildCoachContext({ title: 'Game', target_price: null }, [], [], now)).toMatchObject({
      targetPrice: null, monthlyBudget: null, remainingBudget: null,
    })
  })

  test('accepts a valid response and rejects incomplete text', () => {
    expect(parseCoachResponse({ reflection: 'Pause.', tradeoff: 'Costs ₱600.', next_step: 'Wait a week.' })).toEqual({
      reflection: 'Pause.', tradeoff: 'Costs ₱600.', next_step: 'Wait a week.',
    })
    expect(() => parseCoachResponse({ reflection: 'Only one field' })).toThrow('incomplete')
  })
})
