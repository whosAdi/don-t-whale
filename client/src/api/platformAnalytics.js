const dateOnly = (value) => String(value || '').slice(0, 10)
const inRange = (value, start, end) => {
  const day = dateOnly(value)
  return Boolean(day) && (!start || day >= start) && (!end || day <= end)
}
const sameId = (left, right) => left != null && right != null && String(left) === String(right)
const categoryNames = { game: 'Game', in_game: 'In-game item', subscription: 'Subscription', dlc: 'DLC', cosmetic: 'Cosmetic' }
const totals = (rows, label) => [...rows].map(([name, amount]) => ({ [label]: name, amount })).sort((a, b) => b.amount - a.amount)

export function platformAnalytics({ users, posts, games, expenses, start = '', end = '' }) {
  const selectedExpenses = expenses.filter((item) => inRange(item.expense_date, start, end))
  const selectedPosts = posts.filter((item) => inRange(item.created_at, start, end))
  const selectedUsers = users.filter((item) => inRange(item.created_at, start, end))
  const months = new Map(), gameSpend = new Map(), categories = new Map(), growth = new Map(), discussed = new Map()
  for (const expense of selectedExpenses) {
    const amount = Number(expense.amount) || 0
    const month = dateOnly(expense.expense_date).slice(0, 7)
    const game = expense.custom_game_title || games.find((item) => sameId(item.id, expense.game_id))?.title || 'Unspecified game'
    const category = categoryNames[expense.type] || expense.type || 'Other'
    months.set(month, (months.get(month) || 0) + amount)
    gameSpend.set(game, (gameSpend.get(game) || 0) + amount)
    categories.set(category, (categories.get(category) || 0) + amount)
  }
  for (const user of selectedUsers) {
    const month = dateOnly(user.created_at).slice(0, 7)
    growth.set(month, (growth.get(month) || 0) + 1)
  }
  for (const post of selectedPosts) {
    const game = post.custom_game_title || games.find((item) => sameId(item.id, post.game_id))?.title
    if (game) discussed.set(game, (discussed.get(game) || 0) + 1)
  }
  return {
    start, end,
    spending: selectedExpenses.reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
    byMonth: [...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount })),
    byGame: totals(gameSpend, 'name'), byCategory: totals(categories, 'name'),
    games: [...discussed].map(([title, count]) => ({ title, posts: count })).sort((a, b) => b.posts - a.posts),
    growth: [...growth].sort(([a], [b]) => a.localeCompare(b)).map(([month, total]) => ({ month, total })),
  }
}
