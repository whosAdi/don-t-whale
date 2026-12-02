import { expect, test } from 'vitest'
import { mergeAdminPurchases } from '../src/api/adminPurchaseMerge'

test('shows manual and wishlist purchases once each in admin overview', () => {
  const rows = mergeAdminPurchases({
    expenses: [
      { id: 1, user_id: 2, title: 'Manual game', game_id: null, amount: 25, expense_date: '2026-12-01' },
      { id: 2, user_id: 2, title: 'Wishlist game', game_id: 5, amount: 20, expense_date: '2026-12-02' },
    ],
    purchases: [{ id: 9, user_id: 2, wishlist_id: 7, expense_id: 2, mood: 'happy' }],
    wishlists: [{ id: 7, game_id: 5, title: 'Wishlist game' }],
    games: [{ id: 5, title: 'Catalog game' }],
    users: [{ id: 2, username: 'player' }],
  })
  expect(rows).toHaveLength(2)
  expect(rows.map((row) => row.game)).toEqual(['Catalog game', 'Manual game'])
  expect(rows[0]).toMatchObject({ amount: 20, mood: 'happy', purchased_at: '2026-12-02' })
  expect(rows[1]).toMatchObject({ title: 'Manual game', amount: 25, mood: null, purchased_at: '2026-12-01' })
})
