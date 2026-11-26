const test = require('node:test')
const assert = require('node:assert/strict')
const { deleteAccount } = require('../functions/src/controllers/admin/deleteAccount')

function fixture(actorRole = 'admin') {
  const deleted = []
  const records = {
    actor: { id: 'actor', role: actorRole, status: 'active' },
    target: { id: 'target', role: 'user', status: 'active' },
  }
  const owned = { id: 'expense-1', name: 'expenses', data: () => ({ user_id: 'target' }) }
  owned.ref = owned
  const auth = {
    verifyIdToken: async () => ({ uid: 'actor' }),
    updateUser: async (uid, fields) => { deleted.push(['auth.update', uid, fields.disabled]) },
    deleteUser: async (uid) => { deleted.push(['auth', uid]) },
  }
  const db = {
    collection: (name) => ({
      doc: (uid) => ({ get: async () => ({ exists: Boolean(records[uid]), data: () => records[uid] }), update: async (fields) => { deleted.push([name + '.update', uid, fields.status]) }, id: uid, name }),
      where: () => ({ get: async () => ({ docs: name === 'expenses' ? [owned] : [] }) }),
    }),
    batch: () => ({ delete: (ref) => deleted.push([ref.name, ref.id]), set: (ref, value) => deleted.push([ref.name, value.action]), commit: async () => {} }),
  }
  return { auth, db, deleted }
}

test('admin account deletion removes Authentication and profile records and writes an audit entry', async () => {
  const context = fixture()
  const result = await deleteAccount(context, { authorization: 'Bearer token', uid: 'target' })
  assert.equal(result.status, 200)
  assert.deepEqual(context.deleted, [['users.update', 'target', 'suspended'], ['auth.update', 'target', true], ['expenses', 'expense-1'], ['auth', 'target'], ['users', 'target'], ['public_profiles', 'target'], ['audit_logs', 'user.delete']])
})

test('moderators cannot delete accounts and admins cannot delete themselves', async () => {
  const moderator = fixture('moderator')
  assert.equal((await deleteAccount(moderator, { authorization: 'Bearer token', uid: 'target' })).status, 403)
  assert.equal(moderator.deleted.length, 0)
  const admin = fixture()
  assert.equal((await deleteAccount(admin, { authorization: 'Bearer token', uid: 'actor' })).status, 409)
  assert.equal(admin.deleted.length, 0)
})
