import { describe, expect, test, vi } from 'vitest'
import { buildRecapContext, buildRecapRequest, parseRecapResponse, requestMonthlyRecap } from '../src/utils/monthlyRecap'

const report = {
  byMonth: [{ month: '2026-09', amount: 40, budget: 100 }, { month: '2026-10', amount: 60, budget: 100 }],
  byGame: [{ name: 'Example Game', amount: 100 }],
  byCategory: [{ name: 'Game', amount: 100 }],
  expenses: [{ title: 'Private purchase', expense_date: '2026-10-12', type: 'game', game_title: 'Example Game', amount: 60 }],
}

describe('monthly spending recap', () => {
  test('uses report aggregates and compares the latest month with its preceding month', () => {
    const context = buildRecapContext(report)
    expect(context).toEqual({ month: '2026-10', spent: 60, budget: 100, previousMonth: '2026-09', previousSpent: 40, topGame: { name: 'Example Game', amount: 60 }, topCategory: { name: 'Game', amount: 60 }, currency: 'PHP' })
    expect(JSON.stringify(context)).not.toContain('Private purchase')
  })

  test('does not claim a change when the prior month is outside the report', () => {
    expect(buildRecapContext({ ...report, byMonth: [report.byMonth[1]] }).previousSpent).toBeNull()
  })

  test('asks the model for words only and rejects invented numeric claims', () => {
    const context = buildRecapContext(report)
    expect(buildRecapRequest(context)).toMatchObject({ kind: 'recap', context })
    expect(() => parseRecapResponse({ summary: 'You spent ₱999 this month.' })).toThrow('invalid')
    expect(parseRecapResponse({ summary: 'Spending rose from the previous month, mostly in games.' })).toBe('Spending rose from the previous month, mostly in games.')
  })

  test('sends only calculated context and a sign-in token to Gemini server', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ summary: 'Spending rose from last month.' }) }))
    expect(await requestMonthlyRecap(report, fetchImpl, async () => 'firebase-token')).toBe('Spending rose from last month.')
    expect(fetchImpl.mock.calls[0][0]).toBe('/api/whaled/chat')
    expect(fetchImpl.mock.calls[0][1].body).not.toContain('Private purchase')
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer firebase-token')
  })
})
