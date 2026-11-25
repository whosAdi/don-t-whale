const categoryNames = { game: 'Game', in_game: 'In-game item', subscription: 'Subscription', dlc: 'DLC', cosmetic: 'Cosmetic' }
const sameId = (a, b) => a != null && b != null && String(a) === String(b)
const dateOnly = (value) => String(value || '').slice(0, 10)

export function summarizeSpending({ expenses, budgets, wishlists, games, start, end }) {
  const rows = expenses.filter((item) => {
    const day = dateOnly(item.expense_date)
    return day && (!start || day >= start) && (!end || day <= end)
  })
  const monthTotals = new Map()
  const gameTotals = new Map()
  const categories = new Map()
  for (const expense of rows) {
    const amount = Number(expense.amount) || 0
    const month = dateOnly(expense.expense_date).slice(0, 7)
    monthTotals.set(month, (monthTotals.get(month) || 0) + amount)
    const game = expense.custom_game_title || expense.game_title || games.find((item) => sameId(item.id, expense.game_id))?.title || 'Unspecified game'
    gameTotals.set(game, (gameTotals.get(game) || 0) + amount)
    const category = categoryNames[expense.type] || expense.type || 'Other'
    const current = categories.get(category) || { name: category, amount: 0, regretSum: 0, ratedCount: 0 }
    current.amount += amount
    if (expense.regret_rating != null && Number.isFinite(Number(expense.regret_rating))) {
      current.regretSum += Number(expense.regret_rating)
      current.ratedCount += 1
    }
    categories.set(category, current)
  }
  const inRange = (month) => (!start || month >= start.slice(0, 7)) && (!end || month <= end.slice(0, 7))
  const budgetByMonth = new Map(budgets.filter((item) => inRange(item.month)).map((item) => [item.month, Number(item.amount) || 0]))
  const byMonth = [...new Set([...monthTotals.keys(), ...budgetByMonth.keys()])].sort().map((month) => ({
    month, amount: monthTotals.get(month) || 0, budget: budgetByMonth.get(month) ?? null,
  }))
  const byGame = [...gameTotals].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount)
  const byCategory = [...categories.values()].map(({ name, amount, regretSum, ratedCount }) => ({
    name, amount, averageRegret: ratedCount ? regretSum / ratedCount : null, ratedCount,
  })).sort((a, b) => b.amount - a.amount)
  const mostRegrettedCategory = byCategory.filter((item) => item.ratedCount)
    .sort((a, b) => b.averageRegret - a.averageRegret || b.ratedCount - a.ratedCount)[0]?.name || null
  const wishlistTotal = wishlists.filter((item) => item.status === 'wishlist')
    .reduce((total, item) => total + (Number(item.target_price) || 0), 0)
  return { start, end, total: rows.reduce((total, item) => total + (Number(item.amount) || 0), 0), count: rows.length,
    byMonth, byGame, byCategory, mostRegrettedCategory, wishlistTotal,
    expenses: rows.sort((a, b) => dateOnly(b.expense_date).localeCompare(dateOnly(a.expense_date))),
  }
}
