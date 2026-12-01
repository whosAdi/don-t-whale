import { describe, expect, test, vi } from 'vitest'
import { askWhaled } from '../src/api/whaled'

const item = { id: 7, user_id: 'member', status: 'wishlist', title: 'Game', target_price: 600 }
const answers = { why: 'Friends', when: 'Next weekend', tradeoff: 'Another game' }
const result = { reflection: 'Friends matter.', tradeoff: 'This uses ₱600.', next_step: 'Wait a week.' }

describe('Whaled request', () => {
  test('sends only summary data and a sign-in token to the server', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => result }))
    const output = await askWhaled(item, answers, {
      getAccount: async () => ({ id: 'member', status: 'active' }),
      getOwn: async (name) => name === 'budgets' ? [{ month: new Date().toISOString().slice(0, 7), amount: 2000 }] : [],
      fetchImpl, getToken: async () => 'firebase-token',
    })
    expect(output).toEqual(result)
    expect(fetchImpl.mock.calls[0][0]).toBe('/api/whaled/chat')
    const request = fetchImpl.mock.calls[0][1]
    expect(request.headers.Authorization).toBe('Bearer firebase-token')
    expect(JSON.parse(request.body)).toMatchObject({ kind: 'coach', context: { item: 'Game', targetPrice: 600 }, answers })
    expect(request.body).not.toContain('llama3.2')
  })

  test('rejects a wishlist item that is not owned by the signed-in member', async () => {
    await expect(askWhaled({ ...item, user_id: 'other' }, answers, {
      getAccount: async () => ({ id: 'member' }), getOwn: async () => [], fetchImpl: vi.fn(),
    })).rejects.toThrow('not found')
  })
})
