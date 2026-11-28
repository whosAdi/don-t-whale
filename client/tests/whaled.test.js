import { describe, expect, test } from 'vitest'
import { buildCoachContext, buildOllamaRequest, parseCoachResponse } from '../src/utils/whaled'

const now = new Date('2026-11-28T12:00:00Z')
const answers = { why: 'Friends want to play', when: 'Next weekend', tradeoff: 'Wait on another game' }

describe('local Whaled coach', () => {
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

  test('builds a nonstreaming local Llama request with a structured response schema', () => {
    const request = buildOllamaRequest({ item: 'Game', targetPrice: 600 }, answers)
    expect(request.model).toBe('llama3.2:3b')
    expect(request.stream).toBe(false)
    expect(request.format.required).toEqual(['reflection', 'tradeoff', 'next_step'])
    expect(request.messages[1].content).toContain('Friends want to play')
  })

  test('accepts a valid response and rejects incomplete text', () => {
    expect(parseCoachResponse({ message: { content: JSON.stringify({ reflection: 'Pause.', tradeoff: 'Costs ₱600.', next_step: 'Wait a week.' }) } })).toEqual({
      reflection: 'Pause.', tradeoff: 'Costs ₱600.', next_step: 'Wait a week.',
    })
    expect(() => parseCoachResponse({ message: { content: '{"reflection":"Only one field"}' } })).toThrow('incomplete')
  })
})
