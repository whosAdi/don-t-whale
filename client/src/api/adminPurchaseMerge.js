export function mergeAdminPurchases({ expenses, purchases, wishlists, games, users }) {
  const byExpense = new Map(purchases.map((purchase) => [String(purchase.expense_id), purchase]))
  const byWishlist = new Map(wishlists.map((wish) => [String(wish.id), wish]))
  const byGame = new Map(games.map((game) => [String(game.id), game.title]))
  const byUser = new Map(users.map((user) => [String(user.id), user.username]))

  return expenses.map((expense) => {
    const purchase = byExpense.get(String(expense.id))
    const wish = purchase && byWishlist.get(String(purchase.wishlist_id))
    return {
      id: expense.id,
      username: byUser.get(String(expense.user_id)) || 'Former member',
      title: expense.title || wish?.title || 'Unknown item',
      game: byGame.get(String(expense.game_id)) || expense.custom_game_title || wish?.custom_game_title || expense.title || wish?.title || 'Unknown item',
      amount: expense.amount,
      mood: purchase?.mood ?? null,
      purchased_at: expense.expense_date,
    }
  }).sort((left, right) => String(right.purchased_at).localeCompare(String(left.purchased_at)) || Number(right.id) - Number(left.id))
}
