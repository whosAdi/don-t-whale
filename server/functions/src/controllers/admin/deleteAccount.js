exports.deleteAccount = async ({ auth, db }, { authorization, uid }) => {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null
  if (!token) return { status: 401, message: 'Sign in required' }
  let decoded
  try { decoded = await auth.verifyIdToken(token) }
  catch { return { status: 401, message: 'Invalid session' } }
  if (!uid || uid.includes('/')) return { status: 400, message: 'Invalid user ID' }
  if (decoded.uid === uid) return { status: 409, message: 'You cannot delete your own account' }
  const actor = await db.collection('users').doc(decoded.uid).get()
  if (!actor.exists || actor.data().role !== 'admin' || actor.data().status !== 'active') {
    return { status: 403, message: 'Admin role required' }
  }
  const target = await db.collection('users').doc(uid).get()
  if (!target.exists) return { status: 404, message: 'User not found' }
  if (target.data().role === 'admin') return { status: 403, message: 'Admin accounts cannot be deleted here' }
  await db.collection('users').doc(uid).update({ status: 'suspended' })
  try { await auth.updateUser(uid, { disabled: true }) }
  catch (error) { if (error.code !== 'auth/user-not-found') throw error }
  const privateTables = ['budgets', 'expenses', 'wishlists', 'purchases', 'notifications']
  for (const table of privateTables) {
    const documents = (await db.collection(table).where('user_id', '==', target.data().id).get()).docs
    for (let index = 0; index < documents.length; index += 400) {
      const purge = db.batch()
      documents.slice(index, index + 400).forEach((document) => purge.delete(document.ref))
      await purge.commit()
    }
  }
  try { await auth.deleteUser(uid) }
  catch (error) { if (error.code !== 'auth/user-not-found') throw error }
  const batch = db.batch()
  batch.delete(db.collection('users').doc(uid))
  batch.delete(db.collection('public_profiles').doc(uid))
  const auditRef = db.collection('audit_logs').doc()
  batch.set(auditRef, {
    id: auditRef.id, admin_id: actor.data().id, action: 'user.delete', target_type: 'user', target_id: target.data().id,
    details: { username: target.data().username, role: target.data().role }, created_at: new Date().toISOString(),
  })
  await batch.commit()
  return { status: 200, message: 'Account deleted' }
}
