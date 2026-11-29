export function googleUsername(displayName, email, uid) {
  const clean = (value) => String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const base = clean(displayName) || clean(String(email || '').split('@')[0]) || 'Player'
  return `${base.slice(0, 19)}-${String(uid).slice(0, 10)}`
}
