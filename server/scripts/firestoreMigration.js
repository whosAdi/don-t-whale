const DECIMAL_TABLE_COLUMNS = new Map([
    ['budgets', new Set(['amount'])],
    ['expenses', new Set(['amount'])],
    ['items', new Set(['price'])],
    ['posts', new Set(['price'])],
    ['wishlists', new Set(['target_price'])],
]);
const path = require('node:path');
const fs = require('node:fs/promises');
const AVATAR_LIMIT = 500 * 1024;

function buildPublicProfile(row) {
    const { id, username, avatar, bio, preferred_platform, status } = row;
    return { id, username, avatar, bio, preferred_platform, status };
}

function avatarDataUrl(mime, bytes, maxBytes = AVATAR_LIMIT) {
    if (bytes.length > maxBytes) throw new Error(`Avatar is too large for Firestore (${bytes.length} bytes)`);
    return `data:${mime};base64,${bytes.toString('base64')}`;
}

async function embedAvatars(users) {
    const mimeByExtension = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp' };
    const directory = path.resolve(__dirname, '../uploads/avatars');
    for (const user of users) {
        if (!user.avatar) continue;
        const filename = path.basename(user.avatar);
        if (user.avatar !== `/uploads/avatars/${filename}` || !/^[A-Za-z0-9_.-]+$/.test(filename)) {
            throw new Error(`Unexpected avatar path for user ${user.id}`);
        }
        const mime = mimeByExtension[path.extname(filename).toLowerCase()];
        if (!mime) throw new Error(`Unsupported avatar type for user ${user.id}`);
        const bytes = await fs.readFile(path.join(directory, filename));
        user.avatar = avatarDataUrl(mime, bytes);
    }
}

function transformRow(table, row, decimalColumns = DECIMAL_TABLE_COLUMNS.get(table) || new Set()) {
    const result = {};
    for (const [key, value] of Object.entries(row)) {
        if (table === 'users' && key === 'password_hash') continue;
        if (value === null || value === undefined) {
            result[key] = null;
        } else if (decimalColumns.has(key)) {
            result[key] = Number(value);
        } else if (key === 'details' && typeof value === 'string') {
            result[key] = JSON.parse(value);
        } else if (value instanceof Date) {
            result[key] = value.toISOString();
        } else {
            result[key] = value;
        }
    }
    return result;
}

function buildAuthUser(row) {
    return {
        uid: String(row.id),
        email: row.email,
        displayName: row.username,
        disabled: row.status !== 'active',
        passwordHash: Buffer.from(row.password_hash),
    };
}

async function readSource(pool) {
    const connection = await pool.getConnection();
    try {
        await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        await connection.query('START TRANSACTION WITH CONSISTENT SNAPSHOT');
        const [tables] = await connection.query(
            'SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = ? ORDER BY table_name',
            ['BASE TABLE']
        );
        const data = new Map();
        for (const { name } of tables) {
            if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Unsafe table name: ${name}`);
            const [rows] = await connection.query(`SELECT * FROM \`${name}\` ORDER BY id`);
            data.set(name, rows);
        }
        await connection.commit();
        return data;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

async function importAuthUsers(auth, users) {
    const pending = [];
    for (const row of users) {
        try {
            const existing = await auth.getUser(String(row.id));
            if (existing.email !== row.email) {
                throw new Error(`Auth UID ${row.id} already belongs to another email`);
            }
        } catch (error) {
            if (error.code !== 'auth/user-not-found') throw error;
            try {
                const other = await auth.getUserByEmail(row.email);
                throw new Error(`Email for MySQL user ${row.id} already belongs to Firebase UID ${other.uid}`);
            } catch (emailError) {
                if (emailError.code !== 'auth/user-not-found') throw emailError;
            }
            pending.push(buildAuthUser(row));
        }
    }
    for (let offset = 0; offset < pending.length; offset += 1000) {
        const batch = pending.slice(offset, offset + 1000);
        const result = await auth.importUsers(batch, { hash: { algorithm: 'BCRYPT' } });
        if (result.failureCount) {
            const failed = result.errors.map(({ index, error }) => `${batch[index].uid}: ${error.message}`).join('; ');
            throw new Error(`Firebase Auth import failed: ${failed}`);
        }
    }
    return pending.length;
}

async function uploadFirestore(db, source) {
    for (const [table, rows] of source) {
        for (let offset = 0; offset < rows.length; offset += 400) {
            const batch = db.batch();
            for (const row of rows.slice(offset, offset + 400)) {
                batch.set(db.collection(table).doc(String(row.id)), transformRow(table, row));
            }
            await batch.commit();
        }
    }
    const users = source.get('users') || [];
    for (let offset = 0; offset < users.length; offset += 400) {
        const batch = db.batch();
        for (const row of users.slice(offset, offset + 400)) {
            batch.set(db.collection('public_profiles').doc(String(row.id)), buildPublicProfile(row));
        }
        await batch.commit();
    }
}

async function verifyFirestore(db, source) {
    const mismatches = [];
    for (const [table, rows] of source) {
        const snapshot = await db.collection(table).count().get();
        const actual = snapshot.data().count;
        if (actual !== rows.length) mismatches.push(`${table}: MySQL ${rows.length}, Firestore ${actual}`);
    }
    const profiles = await db.collection('public_profiles').count().get();
    if (profiles.data().count !== (source.get('users') || []).length) mismatches.push('public_profiles count mismatch');
    if (mismatches.length) throw new Error(`Count verification failed: ${mismatches.join('; ')}`);
}

async function main() {
    const args = process.argv.slice(2);
    const apply = args.length === 1 && args[0] === '--apply';
    const exportPath = args.length === 2 && args[0] === '--export' ? path.resolve(args[1]) : null;
    if (args.length && !apply && !exportPath) throw new Error('Usage: node scripts/firestoreMigration.js [--apply | --export FILE]');
    const pool = require('../src/config/db');
    try {
        const source = await readSource(pool);
        await embedAvatars(source.get('users') || []);
        for (const [table, rows] of source) console.log(`${table}: ${rows.length} rows`);
        if (exportPath) {
            const file = await fs.open(exportPath, 'wx', 0o600);
            try {
                await file.writeFile(JSON.stringify([...source]));
            } finally {
                await file.close();
            }
            console.log(`Exported snapshot to ${exportPath}`);
            return;
        }
        if (!apply) {
            console.log('Preview only. Set GOOGLE_APPLICATION_CREDENTIALS and FIREBASE_PROJECT_ID, then rerun with --apply to upload.');
            return;
        }
        if (!process.env.FIREBASE_PROJECT_ID) throw new Error('FIREBASE_PROJECT_ID is required for --apply');
        if (!process.env.GOOGLE_APPLICATION_CREDENTIALS) throw new Error('GOOGLE_APPLICATION_CREDENTIALS is required for --apply');
        const { initializeApp, applicationDefault } = require('firebase-admin/app');
        const { getAuth } = require('firebase-admin/auth');
        const { getFirestore } = require('firebase-admin/firestore');
        const app = initializeApp({ credential: applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID });
        const imported = await importAuthUsers(getAuth(app), source.get('users') || []);
        await uploadFirestore(getFirestore(app), source);
        await verifyFirestore(getFirestore(app), source);
        console.log(`Verified ${source.size} Firestore collections; imported ${imported} Firebase Auth users.`);
    } finally {
        await pool.end();
    }
}

if (require.main === module) {
    main().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
}

module.exports = { transformRow, buildAuthUser, buildPublicProfile, avatarDataUrl, readSource, importAuthUsers, uploadFirestore, verifyFirestore };
