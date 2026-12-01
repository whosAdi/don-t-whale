import { account, own, sameId } from './firestoreStore'
import { firebaseAuth } from './firebase'
import { buildCoachContext, parseCoachResponse } from '../utils/whaled'

export async function askWhaled(item, answers, { getAccount = account, getOwn = own, getToken = () => firebaseAuth?.currentUser?.getIdToken(), fetchImpl = fetch } = {}) {
  const member = await getAccount()
  if (!item || !sameId(item.user_id, member.id) || item.status !== 'wishlist') {
    throw new Error('Wishlist item not found.')
  }
  const cleaned = {}
  for (const key of ['why', 'when', 'tradeoff']) {
    if (typeof answers?.[key] !== 'string' || !answers[key].trim() || answers[key].length > 300) {
      throw new Error('Answer all three questions in 300 characters or fewer each.')
    }
    cleaned[key] = answers[key].trim()
  }
  const [budgets, expenses] = await Promise.all([getOwn('budgets'), getOwn('expenses')])
  const context = buildCoachContext(item, budgets, expenses)
  const token = await getToken()
  if (!token) throw new Error('Please log in again to use Whaled.')
  let response
  try {
    response = await fetchImpl('/api/whaled/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ kind: 'coach', context, answers: cleaned }),
      signal: AbortSignal.timeout(60000),
    })
  } catch {
    throw new Error('Whaled could not reach the coaching service. Please try again.')
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.error || 'Whaled could not respond. Please try again.')
  }
  return parseCoachResponse(await response.json())
}
