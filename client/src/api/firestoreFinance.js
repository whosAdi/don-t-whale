import {
  account, all, create, modify, monthNow, newest, now, one, own,
  ref, remove, runTransaction, sameId, sum, nextId, firestore,
} from './firestoreStore'
import { notifyBudget } from './firestoreNotices'

const expenseTypes = ['game', 'in_game', 'subscription', 'dlc', 'cosmetic']
const byName = (left, right) => String(left.title || left.name).localeCompare(String(right.title || right.name))
const invalid = (message) => { throw new Error(message) }

export async function budgetSummary(month = monthNow()) {
  const [budgets, expenses] = await Promise.all([own('budgets'), own('expenses')])
  const budget = budgets.find((item) => item.month === month)?.amount ?? null
  const monthly = expenses.filter((item) => String(item.expense_date).startsWith(month))
  const spent = sum(monthly, 'amount')
  return {
    month, budget, spent, remaining: budget == null ? null : Number(budget) - spent,
    percentUsed: budget > 0 ? spent / Number(budget) * 100 : null,
    expenseCount: monthly.length,
  }
}

export async function setBudget(amount) {
  if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) invalid('Budget amount must be greater than zero')
  const user = await account()
  const current = (await own('budgets')).find((item) => item.month === monthNow())
  if (current) await modify('budgets', current.id, { amount: Number(amount) })
  else await create('budgets', { user_id: user.id, month: monthNow(), amount: Number(amount) })
  const summary = await budgetSummary()
  await notifyBudget(summary)
  return summary
}

const decorateExpense = (item, games, platforms) => ({
  ...item,
  game_title: item.custom_game_title || games.find((game) => sameId(game.id, item.game_id))?.title || null,
  platform_name: platforms.find((platform) => sameId(platform.id, item.platform_id))?.name || null,
})

export async function listExpenses(params = {}) {
  const [items, games, platforms] = await Promise.all([own('expenses'), all('games'), all('platforms')])
  const expenses = items.filter((item) =>
    (!params.month || String(item.expense_date).startsWith(params.month)) &&
    (!params.type || item.type === params.type) &&
    (!params.game_id || sameId(item.game_id, params.game_id)) &&
    (!params.platform_id || sameId(item.platform_id, params.platform_id)) &&
    (!params.game_name || (item.custom_game_title || games.find((game) => sameId(game.id, item.game_id))?.title) === params.game_name)
  ).sort((left, right) => String(right.expense_date).localeCompare(String(left.expense_date)) || Number(right.id) - Number(left.id))
    .map((item) => decorateExpense(item, games, platforms))
  return { expenses, totals: { count: expenses.length, amount: sum(expenses, 'amount') } }
}

export async function expenseOptions() {
  const [games, platforms] = await Promise.all([all('games'), all('platforms')])
  return { games: games.sort(byName), platforms: platforms.sort(byName), types: expenseTypes }
}

function expenseFields(body) {
  const fields = { ...body }
  if (fields.game_id != null) fields.custom_game_title = null
  if (fields.amount !== undefined) fields.amount = Number(fields.amount)
  if (fields.still_playing !== undefined) fields.still_playing = fields.still_playing ? 1 : 0
  if (fields.game_id === '') fields.game_id = null
  if (fields.platform_id === '') fields.platform_id = null
  return fields
}

export async function saveExpense(id, body) {
  if (!body.title?.trim() && !id) invalid('Title is required')
  if (body.amount !== undefined && (!Number.isFinite(Number(body.amount)) || Number(body.amount) <= 0)) invalid('Amount must be greater than zero')
  const user = await account()
  const fields = expenseFields(body)
  const saved = id
    ? await modify('expenses', id, fields)
    : await create('expenses', {
      user_id: user.id, title: fields.title, type: fields.type,
      amount: fields.amount, expense_date: fields.expense_date,
      game_id: fields.game_id ?? null, custom_game_title: fields.custom_game_title ?? null,
      platform_id: fields.platform_id ?? null, notes: fields.notes ?? null,
      regret_rating: fields.regret_rating ?? null, still_playing: fields.still_playing ?? 1,
      created_at: now(),
    })
  if (!sameId(saved.user_id, user.id)) invalid('Expense not found')
  if (String(saved.expense_date).startsWith(monthNow())) await notifyBudget(await budgetSummary())
  const [games, platforms] = await Promise.all([all('games'), all('platforms')])
  return { expense: decorateExpense(saved, games, platforms) }
}

export async function deleteExpense(id) {
  const user = await account()
  const item = await one('expenses', id)
  if (!item || !sameId(item.user_id, user.id)) invalid('Expense not found')
  const purchases = await own('purchases')
  if (purchases.some((purchase) => sameId(purchase.expense_id, id))) invalid('This expense is linked to a purchase')
  await remove('expenses', id)
  return { id: item.id }
}

const priorityOrder = { high: 0, medium: 1, low: 2 }

export async function listWishlist() {
  const [wishlists, games, items, purchases, expenses] = await Promise.all([
    own('wishlists'), all('games'), all('items'), own('purchases'), own('expenses'),
  ])
  const rows = wishlists.map((wish) => {
    const purchase = purchases.find((item) => sameId(item.wishlist_id, wish.id))
    const expense = purchase && expenses.find((item) => sameId(item.id, purchase.expense_id))
    return {
      ...wish,
      game_title: wish.custom_game_title || games.find((game) => sameId(game.id, wish.game_id))?.title || null,
      item_name: wish.custom_item_name || items.find((item) => sameId(item.id, wish.item_id))?.name || null,
      expense_id: expense?.id ?? null, purchase_amount: expense?.amount ?? null,
      purchase_date: expense?.expense_date ?? null, regret_rating: expense?.regret_rating ?? null,
      still_playing: expense?.still_playing ?? null, mood: purchase?.mood ?? null,
    }
  }).sort((left, right) => Number(left.status !== 'wishlist') - Number(right.status !== 'wishlist') ||
    (priorityOrder[left.priority] ?? 1) - (priorityOrder[right.priority] ?? 1) || newest(left, right))
  const active = rows.filter((item) => item.status === 'wishlist')
  return { items: rows, totals: { count: active.length, target_total: sum(active, 'target_price') } }
}

export async function wishlistOptions() {
  const [games, items] = await Promise.all([all('games'), all('items')])
  return { games: games.sort(byName), items: items.sort(byName) }
}

export async function saveWishlist(id, body) {
  const user = await account()
  const fields = { ...body }
  if (fields.game_id != null) fields.custom_game_title = null
  if (fields.item_id != null) fields.custom_item_name = null
  if (fields.target_price !== undefined && fields.target_price !== null) fields.target_price = Number(fields.target_price)
  if (fields.item_id != null) {
    const item = await one('items', fields.item_id)
    if (!item || !sameId(item.game_id, fields.game_id)) invalid('The selected item must belong to the selected game')
  }
  if (id) {
    const current = await one('wishlists', id)
    if (!current || !sameId(current.user_id, user.id)) invalid('Wishlist item not found')
    if (current.status !== 'wishlist') invalid('Purchased wishlist items cannot be edited')
    await modify('wishlists', id, fields)
  } else {
    await create('wishlists', {
      user_id: user.id, title: fields.title, game_id: fields.game_id ?? null,
      custom_game_title: fields.custom_game_title ?? null, item_id: fields.item_id ?? null,
      custom_item_name: fields.custom_item_name ?? null, target_price: fields.target_price ?? null,
      priority: fields.priority || 'medium', status: 'wishlist', created_at: now(),
    })
  }
  return listWishlist()
}

export async function deleteWishlist(id) {
  const user = await account()
  const item = await one('wishlists', id)
  if (!item || !sameId(item.user_id, user.id)) invalid('Wishlist item not found')
  if (item.status !== 'wishlist') invalid('Purchased wishlist items cannot be removed')
  await remove('wishlists', id)
  return { id: item.id }
}

export async function purchaseWishlist(id, body) {
  const user = await account()
  const expenseId = nextId()
  const purchaseId = nextId()
  const result = await runTransaction(firestore, async (transaction) => {
    const wishRef = ref('wishlists', id)
    const snapshot = await transaction.get(wishRef)
    const wish = snapshot.data()
    if (!wish || !sameId(wish.user_id, user.id)) invalid('Wishlist item not found')
    if (wish.status !== 'wishlist') invalid('This wishlist item has already been purchased')
    const expense = {
      id: expenseId, user_id: user.id, game_id: wish.game_id ?? null,
      title: wish.title, type: body.expense_type, amount: Number(body.amount),
      expense_date: body.purchase_date, custom_game_title: wish.custom_game_title ?? null,
      platform_id: null, notes: 'Purchased from wishlist', regret_rating: body.regret_rating ?? null,
      still_playing: 1, created_at: now(),
    }
    const purchase = {
      id: purchaseId, user_id: user.id, wishlist_id: wish.id, expense_id: expenseId,
      mood: body.mood ?? null, regret_rating: body.regret_rating ?? null, purchased_at: now(),
    }
    transaction.set(ref('expenses', expenseId), expense)
    transaction.set(ref('purchases', purchaseId), purchase)
    transaction.update(wishRef, { status: 'purchased' })
    return { wishlist_id: wish.id, expense_id: expenseId, purchase_id: purchaseId, amount: expense.amount, expense_date: expense.expense_date }
  })
  if (String(result.expense_date).startsWith(monthNow())) await notifyBudget(await budgetSummary())
  return result
}

export async function checkInWishlist(id, body) {
  const user = await account()
  const purchase = (await own('purchases')).find((item) => sameId(item.wishlist_id, id))
  if (!purchase) invalid('Purchase not found')
  const wish = await one('wishlists', id)
  if (!wish || !sameId(wish.user_id, user.id)) invalid('Purchase not found')
  const expense = await one('expenses', purchase.expense_id)
  if (!expense || !sameId(expense.user_id, user.id)) invalid('Purchase not found')
  const rating = body.regret_rating ?? null
  await runTransaction(firestore, async (transaction) => {
    transaction.update(ref('purchases', purchase.id), { regret_rating: rating })
    transaction.update(ref('expenses', expense.id), { regret_rating: rating, still_playing: body.still_playing ? 1 : 0 })
  })
  return { regret_rating: rating, still_playing: Boolean(body.still_playing) }
}
