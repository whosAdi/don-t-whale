import { verifyFirebaseToken } from '../../server/firebaseAuth.js'
import { generateGeminiResponse } from '../../server/gemini.js'

const shortText = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max
const money = (value) => value === null || (typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= 1e9)

function validContext(kind, context) {
  if (!context || typeof context !== 'object' || context.currency !== 'PHP') return false
  if (kind === 'coach') return shortText(context.item, 120) &&
    ['targetPrice', 'monthlyBudget', 'spentThisMonth', 'remainingBudget', 'recentSpending'].every((key) => money(context[key])) &&
    Number.isInteger(context.recentExpenseCount) && context.recentExpenseCount >= 0 && context.recentExpenseCount <= 100000
  if (kind === 'recap') return /^\d{4}-(0[1-9]|1[0-2])$/.test(context.month) &&
    ['spent', 'budget', 'previousSpent'].every((key) => money(context[key])) &&
    (context.previousMonth === null || /^\d{4}-(0[1-9]|1[0-2])$/.test(context.previousMonth)) &&
    ['topGame', 'topCategory'].every((key) => context[key] === null ||
      (context[key] && shortText(context[key].name, 120) && money(context[key].amount)))
  return false
}

function validAnswer(kind, value) {
  if (kind === 'coach') return ['why', 'when', 'tradeoff'].every((key) => shortText(value?.[key], 300))
  return kind === 'recap' && value === undefined
}

function checkedResult(kind, value) {
  const fields = kind === 'coach' ? ['reflection', 'tradeoff', 'next_step'] : ['summary']
  if (!fields.every((key) => shortText(value?.[key], kind === 'coach' ? 500 : 400))) throw Object.assign(new Error('Gemini returned an incomplete response. Please try again.'), { status: 502 })
  if (kind === 'recap' && /[\d₱$€£¥%]/u.test(value.summary)) throw Object.assign(new Error('Gemini returned an invalid recap. Please try again.'), { status: 502 })
  return Object.fromEntries(fields.map((key) => [key, value[key].trim()]))
}

export function createWhaledHandler({ verifyToken = verifyFirebaseToken, generate = generateGeminiResponse } = {}) {
  return async (req, res) => {
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
    const token = /^Bearer (.+)$/.exec(req.headers.authorization || '')?.[1]
    if (!token) return res.status(401).json({ error: 'Please log in again.' })
    try { await verifyToken(token) }
    catch { return res.status(401).json({ error: 'Please log in again.' }) }
    const { kind, context, answers } = req.body || {}
    if (!validContext(kind, context) || !validAnswer(kind, answers) || JSON.stringify(req.body).length > 4000) {
      return res.status(400).json({ error: 'Invalid Whaled request.' })
    }
    try {
      const output = await generate(kind, context, answers)
      return res.status(200).json(checkedResult(kind, output))
    } catch (error) {
      return res.status(error.status || 502).json({ error: error.status ? error.message : 'Whaled could not respond. Please try again.' })
    }
  }
}

export default createWhaledHandler()
