const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');

async function main() {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!projectId?.startsWith('demo-') ||
        !process.env.FIRESTORE_EMULATOR_HOST ||
        !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
        throw new Error('This seed script only runs with a demo project and both local emulators.');
    }
    const app = initializeApp({ projectId });
    const auth = getAuth(app);
    const db = getFirestore(app);
    const users = [
        { id: 1, username: 'admin', email: 'admin@example.test', role: 'admin' },
        { id: 2, username: 'member', email: 'member@example.test', role: 'user' },
        { id: 3, username: 'friend', email: 'friend@example.test', role: 'user' },
    ];
    for (const user of users) {
        try { await auth.getUser(String(user.id)); }
        catch (error) {
            if (error.code !== 'auth/user-not-found') throw error;
            await auth.createUser({ uid: String(user.id), email: user.email, password: 'DemoPass123!', displayName: user.username });
        }
    }
    const batch = db.batch();
    for (const user of users) {
        const profile = { id: user.id, username: user.username, avatar: null, bio: null, preferred_platform: null, status: 'active' };
        batch.set(db.collection('users').doc(String(user.id)), { ...profile, email: user.email, role: user.role, created_at: '2026-11-25 00:00:00' });
        batch.set(db.collection('public_profiles').doc(String(user.id)), profile);
    }
    const fixtures = {
        games: [{ id: 1, title: 'Test Game', genre: 'Adventure', image_url: null, description: 'Demo game' }],
        platforms: [{ id: 1, name: 'PC' }],
        categories: [{ id: 1, name: 'Discussion', type: 'post' }],
        items: [{ id: 1, game_id: 1, name: 'Test Item', type: 'other', price: 5 }],
        budgets: [{ id: 1, user_id: 2, month: new Date().toISOString().slice(0, 7), amount: 100 }],
        expenses: [{ id: 1, user_id: 2, game_id: 1, custom_game_title: null, title: 'Test Game', type: 'game', amount: 25, expense_date: new Date().toISOString().slice(0, 10), platform_id: 1, notes: null, regret_rating: null, still_playing: 1, created_at: '2026-11-25 00:00:00' }],
        wishlists: [{ id: 1, user_id: 2, game_id: 1, custom_game_title: null, item_id: null, custom_item_name: null, title: 'Next Game', target_price: 30, priority: 'medium', status: 'wishlist', created_at: '2026-11-25 00:00:00' }],
        posts: [{ id: 1, user_id: 2, type: 'discussion', title: 'Welcome', body: 'Demo discussion', category_id: 1, game_id: 1, custom_game_title: null, item_id: null, custom_item_name: null, price: null, is_hidden: 0, is_pinned: 0, is_locked: 0, created_at: '2026-11-25 00:00:00', updated_at: '2026-11-25 00:00:00' }],
        comments: [{ id: 1, post_id: 1, user_id: 3, parent_id: null, body: 'Hello!', is_hidden: 0, created_at: '2026-11-25 00:00:00' }],
    };
    for (const [table, rows] of Object.entries(fixtures)) {
        for (const row of rows) batch.set(db.collection(table).doc(String(row.id)), row);
    }
    await batch.commit();
    console.log('Seeded local demo Firebase emulators with three test users.');
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
