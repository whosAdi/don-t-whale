const amount = (value) => {
  if (value === null || value === undefined || value === '') return null
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : null
}

export function buildCoachContext(item, budgets, expenses, now = new Date()) {
  const today = now.toISOString().slice(0, 10)
  const month = today.slice(0, 7)
  const since = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10)
  const monthlyBudget = amount(budgets.find((row) => row.month === month)?.amount)
  const total = (rows) => Math.round(rows.reduce((sum, row) => sum + (amount(row.amount) || 0), 0) * 100) / 100
  const spentThisMonth = total(expenses.filter((row) => String(row.expense_date || '').slice(0, 7) === month))
  const recent = expenses.filter((row) => {
    const day = String(row.expense_date || '').slice(0, 10)
    return day >= since && day <= today
  })
  return {
    item: String(item.title || '').slice(0, 120),
    targetPrice: amount(item.target_price),
    monthlyBudget,
    spentThisMonth,
    remainingBudget: monthlyBudget === null ? null : Math.round((monthlyBudget - spentThisMonth) * 100) / 100,
    recentSpending: total(recent),
    recentExpenseCount: recent.length,
    currency: 'PHP',
  }
}

export function parseCoachResponse(value) {
  const result = {}
  for (const key of ['reflection', 'tradeoff', 'next_step']) {
    if (typeof value?.[key] !== 'string' || !value[key].trim()) {
      throw new Error('Whaled returned an incomplete response. Please try again.')
    }
    result[key] = value[key].trim().slice(0, 500)
  }
  return result
}
