export function suspensionEnd(account) {
  const value = account?.suspended_until
  if (!value) return null
  const milliseconds = typeof value.toMillis === 'function' ? value.toMillis() : Date.parse(value)
  return Number.isFinite(milliseconds) ? milliseconds : null
}

export function isSuspended(account, now = Date.now()) {
  if (account?.status !== 'suspended') return false
  const end = suspensionEnd(account)
  return end === null || end > now
}

export function canUseApp(account, now = Date.now()) {
  return account?.status === 'active' || account?.status === 'suspended' && !isSuspended(account, now)
}

export function formatRemaining(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor(seconds % 86400 / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  const remainingSeconds = seconds % 60
  return days ? `${days}d ${hours}h ${minutes}m` : hours ? `${hours}h ${minutes}m ${remainingSeconds}s` : `${minutes}m ${remainingSeconds}s`
}
