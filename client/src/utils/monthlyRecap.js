import { summarizeSpending } from '../api/spendingReport'
import { firebaseAuth } from '../api/firebase'

const priorMonth = (month) => {
  const [year, number] = month.split('-').map(Number)
  return number === 1 ? `${year - 1}-12` : `${year}-${String(number - 1).padStart(2, '0')}`
}

export function buildRecapContext(report) {
  const latest = report?.byMonth?.at(-1)
  if (!latest) return null
  const month = latest.month
  const monthly = summarizeSpending({
    expenses: report.expenses || [], budgets: [], wishlists: [], games: [],
    start: `${month}-01`, end: `${month}-31`,
  })
  const previousMonth = priorMonth(month)
  const previous = report.byMonth.find((item) => item.month === previousMonth)
  return {
    month, spent: latest.amount, budget: latest.budget,
    previousMonth: previous ? previousMonth : null,
    previousSpent: previous ? previous.amount : null,
    topGame: monthly.byGame[0] || null,
    topCategory: monthly.byCategory[0] ? { name: monthly.byCategory[0].name, amount: monthly.byCategory[0].amount } : null,
    currency: 'PHP',
  }
}

export function buildRecapRequest(context) {
  return { kind: 'recap', context }
}

export function parseRecapResponse(value) {
  const summary = typeof value?.summary === 'string' ? value.summary.trim() : ''
  if (!summary || summary.length > 400 || /[\d₱$€£¥%]/u.test(summary)) {
    throw new Error('The recap returned an invalid response. Try again.')
  }
  return summary
}

export async function requestMonthlyRecap(report, fetchImpl = fetch, getToken = () => firebaseAuth?.currentUser?.getIdToken()) {
  const context = buildRecapContext(report)
  if (!context) throw new Error('There is no monthly spending to recap yet.')
  const token = await getToken()
  if (!token) throw new Error('Please log in again to generate a recap.')
  let response
  try {
    response = await fetchImpl('/api/whaled/chat', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(buildRecapRequest(context)), signal: AbortSignal.timeout(60000),
    })
  } catch { throw new Error('The recap could not reach the coaching service. Try again.') }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.error || 'The recap could not respond. Try again.')
  }
  return parseRecapResponse(await response.json())
}
