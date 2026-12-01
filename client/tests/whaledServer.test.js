import { describe, expect, test, vi } from 'vitest'
import { createWhaledHandler } from '../api/whaled/chat.js'
import { generateGeminiResponse } from '../server/gemini.js'

const answers = { why: 'Play with friends', when: 'Next week', tradeoff: 'Another game' }
const context = { item: 'Game', targetPrice: 600, monthlyBudget: 2000, spentThisMonth: 500, remainingBudget: 1500, recentSpending: 500, recentExpenseCount: 1, currency: 'PHP' }

function response() {
  return {
    statusCode: 200, body: null,
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

describe('Whaled server', () => {
  test('rejects requests without a verified Firebase ID token', async () => {
    const generate = vi.fn()
    const handler = createWhaledHandler({ verifyToken: async () => { throw new Error('bad token') }, generate })
    const res = response()
    await handler({ method: 'POST', headers: { authorization: 'Bearer invalid' }, body: { kind: 'coach', context, answers } }, res)
    expect(res.statusCode).toBe(401)
    expect(generate).not.toHaveBeenCalled()
  })

  test('rejects oversized prompt data before calling Gemini', async () => {
    const generate = vi.fn()
    const handler = createWhaledHandler({ verifyToken: async () => 'member', generate })
    const res = response()
    await handler({ method: 'POST', headers: { authorization: 'Bearer token' }, body: { kind: 'coach', context, answers: { ...answers, why: 'x'.repeat(301) } } }, res)
    expect(res.statusCode).toBe(400)
    expect(generate).not.toHaveBeenCalled()
  })

  test('returns a checked coach answer from Gemini', async () => {
    const handler = createWhaledHandler({ verifyToken: async () => 'member', generate: async () => ({ reflection: 'Pause.', tradeoff: 'This costs ₱600.', next_step: 'Wait a week.' }) })
    const res = response()
    await handler({ method: 'POST', headers: { authorization: 'Bearer token' }, body: { kind: 'coach', context, answers } }, res)
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual({ reflection: 'Pause.', tradeoff: 'This costs ₱600.', next_step: 'Wait a week.' })
  })

  test('calls Gemini Flash-Lite with a structured JSON response and a server key', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ reflection: 'Pause.', tradeoff: 'Costs ₱600.', next_step: 'Wait.' }) }] } }] }) }))
    const output = await generateGeminiResponse('coach', context, answers, { apiKey: 'server-secret', fetchImpl })
    expect(output.reflection).toBe('Pause.')
    const [url, options] = fetchImpl.mock.calls[0]
    expect(url).toContain('gemini-3.5-flash-lite:generateContent')
    expect(options.headers['x-goog-api-key']).toBe('server-secret')
    expect(JSON.parse(options.body).generationConfig.responseMimeType).toBe('application/json')
  })
})
