import { account, own, sameId } from './firestoreStore'
import { buildCoachContext, buildOllamaRequest, parseCoachResponse } from '../utils/whaled'

export async function askWhaled(item, answers, { getAccount = account, getOwn = own, fetchImpl = fetch } = {}) {
  if (!import.meta.env.DEV) throw new Error('Whaled runs only in local development.')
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
  let response
  try {
    response = await fetchImpl('/api/whaled/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildOllamaRequest(context, cleaned)),
      signal: AbortSignal.timeout(180000),
    })
  } catch {
    throw new Error('Whaled could not reach Ollama. Start Ollama on this computer and try again.')
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    if (response.status === 404 || String(error.error || '').includes('not found')) {
      throw new Error('Llama is not installed. Run: ollama pull llama3.2:3b')
    }
    throw new Error('Whaled could not respond. Check that Ollama is running and try again.')
  }
  return parseCoachResponse(await response.json())
}
