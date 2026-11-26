import { all, own } from './firestoreStore'
import { summarizeSpending } from './spendingReport'

const validDate = (value) => !value || /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00`))

export async function spendingReport(params = {}) {
  const { start = '', end = '' } = params
  if (!validDate(start) || !validDate(end) || start && end && start > end) {
    throw new Error('Choose a valid start and end date')
  }
  const [expenses, budgets, wishlists, games] = await Promise.all([
    own('expenses'), own('budgets'), own('wishlists'), all('games'),
  ])
  return summarizeSpending({ expenses, budgets, wishlists, games, start, end })
}
