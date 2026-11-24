const test = require('node:test');
const assert = require('node:assert/strict');
const { transformRow, buildAuthUser, buildPublicProfile, avatarDataUrl, importAuthUsers } = require('./firestoreMigration');

test('transforms SQL row without exposing password hash', () => {
    const row = {
        id: 7,
        user_id: 2,
        amount: '12.50',
        created_at: '2026-11-25 08:30:00',
        password_hash: '$2b$10$secret',
        details: '{"source":"test"}',
    };
    assert.deepEqual(transformRow('users', row, new Set(['amount'])), {
        id: 7,
        user_id: 2,
        amount: 12.5,
        created_at: '2026-11-25 08:30:00',
        details: { source: 'test' },
    });
});

test('creates Firebase Auth import record with original bcrypt hash', () => {
    const user = buildAuthUser({ id: 7, email: 'a@example.com', username: 'alice', status: 'active', password_hash: '$2b$10$hash' });
    assert.equal(user.uid, '7');
    assert.equal(user.email, 'a@example.com');
    assert.equal(user.displayName, 'alice');
    assert.equal(user.disabled, false);
    assert.deepEqual(user.passwordHash, Buffer.from('$2b$10$hash'));
});

test('public profile omits private account fields', () => {
    assert.deepEqual(buildPublicProfile({
        id: 7, username: 'alice', email: 'a@example.com', password_hash: 'secret',
        role: 'admin', status: 'active', avatar: null, bio: 'Hi', preferred_platform: 'PC',
    }), { id: 7, username: 'alice', avatar: null, bio: 'Hi', preferred_platform: 'PC', status: 'active' });
});

test('avatar data URL accepts a small image and rejects oversized files', () => {
    assert.equal(avatarDataUrl('image/png', Buffer.from([1, 2]), 10), 'data:image/png;base64,AQI=');
    assert.throws(() => avatarDataUrl('image/png', Buffer.alloc(11), 10), /too large/);
});

test('auth import rejects an email already owned by a different UID', async () => {
    const auth = {
        getUser: async () => { const error = new Error('missing'); error.code = 'auth/user-not-found'; throw error },
        getUserByEmail: async () => ({ uid: 'different' }),
        importUsers: async () => { throw new Error('must not import') },
    };
    await assert.rejects(importAuthUsers(auth, [{ id: 7, email: 'a@example.com', password_hash: '$2b$10$hash', status: 'active' }]), /already belongs/);
});
