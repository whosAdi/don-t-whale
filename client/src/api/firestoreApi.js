import {
  budgetSummary, checkInWishlist, deleteExpense, deleteWishlist, expenseOptions,
  listExpenses, listWishlist, purchaseWishlist, saveExpense, saveWishlist,
  setBudget, wishlistOptions,
} from './firestoreFinance'
import {
  deleteComment, deletePost, getPost, listComments, listPosts, postMeta,
  saveComment, savePost, toggleLike, votePost,
} from './firestoreCommunity'
import {
  changeOwnPassword, markNoticeRead, notifications, ownProfile, publicProfile, publicProfileActivity,
  submitReport, updateOwnAvatar, updateOwnProfile,
} from './firestorePeople'
import {
  adminRead, deleteCatalog, deleteEvaluationVote, deleteModeratedContent, deleteUserAccount, evaluationVotes, moderate,
  reviewReport, saveCatalog, updateUser, uploadCatalogImage,
} from './firestoreAdmin'
import { spendingReport } from './firestoreReports'
import { notificationSummary } from './firestoreNotices'
import { followMember, followSummary, listDirectMessages, listMembers, sendDirectMessage, unfollowMember } from './firestoreSocial'

function route(path) {
  return path.split('?')[0].split('/').filter(Boolean).map(decodeURIComponent)
}

async function dispatch(method, path, body, options) {
  const parts = route(path)
  const [root, first, second, third, fourth] = parts
  const params = options?.params || {}
  if (root === 'members' && method === 'get') return listMembers()
  if (root === 'social' && first && second === 'follows' && method === 'get') return followSummary(first)
  if (root === 'social' && first && second === 'follow') {
    if (method === 'post') return followMember(first)
    if (method === 'delete') return unfollowMember(first)
  }
  if (root === 'messages' && !first) {
    if (method === 'get') return listDirectMessages()
    if (method === 'post') return sendDirectMessage(body)
  }
  if (root === 'budget' && first === 'current') {
    if (method === 'get') return budgetSummary(params.month)
    if (method === 'put') return setBudget(body.amount)
  }
  if (root === 'expenses') {
    if (method === 'get' && first === 'options') return expenseOptions()
    if (method === 'get' && !first) return listExpenses(params)
    if (method === 'get' && first) return { expense: (await listExpenses()).expenses.find((item) => String(item.id) === first) }
    if (method === 'post' && !first) return saveExpense(null, body)
    if (method === 'patch' && first) return saveExpense(first, body)
    if (method === 'delete' && first) return deleteExpense(first)
  }
  if (root === 'wishlist') {
    if (method === 'get' && first === 'options') return wishlistOptions()
    if (method === 'get' && !first) return listWishlist()
    if (method === 'post' && !first) return saveWishlist(null, body)
    if (method === 'patch' && first && !second) return saveWishlist(first, body)
    if (method === 'delete' && first) return deleteWishlist(first)
    if (method === 'post' && second === 'purchase') return purchaseWishlist(first, body)
    if (method === 'patch' && second === 'check-in') return checkInWishlist(first, body)
  }
  if (root === 'posts') {
    if (method === 'get' && first === 'meta') return postMeta()
    if (method === 'get' && !first) return listPosts(params)
    if (method === 'get' && second === 'comments' && !third) return listComments(first)
    if (method === 'get' && first && !second) return getPost(first)
    if (method === 'post' && !first) return savePost(null, body)
    if (method === 'patch' && first && !second) return savePost(first, body)
    if (method === 'delete' && first && !second) return deletePost(first)
    if (method === 'post' && second === 'like') return toggleLike('post', first, true)
    if (method === 'delete' && second === 'like') return toggleLike('post', first, false)
    if (method === 'put' && second === 'vote') return votePost(first, body)
    if (method === 'post' && second === 'comments' && !third) return saveComment(first, null, body)
    if (method === 'patch' && second === 'comments' && third && !fourth) return saveComment(first, third, body)
    if (method === 'delete' && second === 'comments' && third && !fourth) return deleteComment(first, third)
    if (method === 'post' && second === 'comments' && fourth === 'like') return toggleLike('comment', third, true)
    if (method === 'delete' && second === 'comments' && fourth === 'like') return toggleLike('comment', third, false)
  }
  if (root === 'profile') {
    if (method === 'get' && first === 'me') return ownProfile()
    if (method === 'get' && first && second === 'activity') return publicProfileActivity(first)
    if (method === 'get' && first) return publicProfile(first)
    if (method === 'patch' && first === 'me' && !second) return updateOwnProfile(body)
    if (method === 'post' && first === 'me' && second === 'avatar') return updateOwnAvatar(body)
    if (method === 'patch' && first === 'me' && second === 'password') {
      await changeOwnPassword(body)
      return null
    }
  }
  if (root === 'notifications') {
    if (method === 'get' && first === 'summary') return notificationSummary()
    if (method === 'get' && !first) return notifications()
    if (method === 'patch' && second === 'read') return markNoticeRead(first)
  }
  if (root === 'reports') {
    if (method === 'get' && first === 'spending') return spendingReport(params)
    if (method === 'post' && !first) return submitReport(body)
  }
  if (root === 'admin') {
    if (method === 'get' && !second) return adminRead(first, params)
    if (method === 'patch' && first === 'users') return updateUser(second, body)
    if (method === 'delete' && first === 'users') return deleteUserAccount(second)
    if (method === 'patch' && first === 'moderation') return moderate(second, third, body)
    if (method === 'delete' && first === 'moderation') return deleteModeratedContent(second, third, options?.data?.reason)
    if (method === 'patch' && first === 'reports') return reviewReport(second, body)
    if (method === 'get' && first === 'evaluations' && third === 'votes') return evaluationVotes(second)
    if (method === 'delete' && first === 'evaluations' && third === 'votes') return deleteEvaluationVote(second, fourth, options?.data?.reason)
    if (first === 'catalog') {
      if (method === 'post' && second === 'image') return uploadCatalogImage(body)
      if (method === 'post') return saveCatalog(second, null, body)
      if (method === 'patch') return saveCatalog(second, third, body)
      if (method === 'delete') return deleteCatalog(second, third)
    }
  }
  throw new Error(`Unsupported app action: ${method.toUpperCase()} ${path}`)
}

async function request(method, path, body, options) {
  try {
    const data = await dispatch(method, path, body, options)
    return { data: { success: true, data, message: 'Saved' } }
  } catch (error) {
    const message = error?.message || 'Unable to complete request'
    const wrapped = new Error(message)
    wrapped.response = { status: error?.code === 'permission-denied' ? 403 : 400, data: { success: false, message } }
    throw wrapped
  }
}

const api = {
  get: (path, options) => request('get', path, null, options),
  post: (path, body, options) => request('post', path, body, options),
  patch: (path, body, options) => request('patch', path, body, options),
  put: (path, body, options) => request('put', path, body, options),
  delete: (path, options) => request('delete', path, null, options),
}

export default api
