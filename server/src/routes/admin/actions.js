const router = require('express').Router();
const db = require('../../config/db');

const reply = (res, status, message, data = null) => res.status(status).json({ success: status < 400, message, data });
const id = (value) => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null;
const note = (value) => typeof value === 'string' ? value.trim().slice(0, 1000) : '';
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const bool = (value) => typeof value === 'boolean';
const adminOnly = (req, res, next) => req.user.role === 'admin' ? next() : reply(res, 403, 'Admin role required');

async function transaction(req, action, targetType, targetId, run) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const result = await run(connection);
        await connection.query('INSERT INTO audit_logs (admin_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, action, targetType, targetId, JSON.stringify(result.details || {})]);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally { connection.release(); }
}
const fail = (status, message) => { const error = new Error(message); error.status = status; throw error; };

router.patch('/users/:id', async (req, res, next) => {
    try {
        const targetId = id(req.params.id);
        const { role, status } = req.body;
        if (!targetId) return reply(res, 400, 'Invalid user ID');
        if (targetId === req.user.id) return reply(res, 409, 'You cannot change your own account');
        if (!has(req.body, 'role') && !has(req.body, 'status')) return reply(res, 400, 'Provide a role or status');
        if (has(req.body, 'role') && !['user', 'moderator', 'admin'].includes(role)) return reply(res, 400, 'Invalid role');
        if (has(req.body, 'status') && !['active', 'suspended', 'banned'].includes(status)) return reply(res, 400, 'Invalid status');
        if (has(req.body, 'role') && req.user.role !== 'admin') return reply(res, 403, 'Admin role required to change roles');
        if (status === 'banned' && req.user.role !== 'admin') return reply(res, 403, 'Admin role required to ban users');
        const result = await transaction(req, 'user.update', 'user', targetId, async (connection) => {
            const [[user]] = await connection.query('SELECT id, role, status FROM users WHERE id = ? FOR UPDATE', [targetId]);
            if (!user) fail(404, 'User not found');
            if (user.role === 'admin' && req.user.role !== 'admin') fail(403, 'Admin role required');
            if (user.role === 'admin' && (role && role !== 'admin' || status && status !== 'active')) {
                const [[count]] = await connection.query("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active'");
                if (Number(count.total) <= 1) fail(409, 'The last active admin cannot be removed');
            }
            const fields = [];
            const values = [];
            if (has(req.body, 'role')) { fields.push('role = ?'); values.push(role); }
            if (has(req.body, 'status')) { fields.push('status = ?'); values.push(status); }
            await connection.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, [...values, targetId]);
            return { details: { before: user, role, status } };
        });
        return reply(res, 200, 'User updated', result);
    } catch (error) { return next(error); }
});

router.patch('/moderation/:type/:id', async (req, res, next) => {
    try {
        const targetId = id(req.params.id);
        const isPost = req.params.type === 'posts';
        if (!targetId || !['posts', 'comments'].includes(req.params.type)) return reply(res, 400, 'Invalid content');
        const allowed = isPost ? ['is_hidden', 'is_pinned', 'is_locked'] : ['is_hidden'];
        const fields = allowed.filter((key) => has(req.body, key));
        if (!fields.length || fields.some((key) => !bool(req.body[key]))) return reply(res, 400, 'Provide valid moderation flags');
        if (fields.includes('is_hidden') && req.body.is_hidden && !note(req.body.reason)) return reply(res, 400, 'A reason is required to hide content');
        await transaction(req, 'moderation.update', isPost ? 'post' : 'comment', targetId, async (connection) => {
            const table = isPost ? 'posts' : 'comments';
            const [[row]] = await connection.query(`SELECT id FROM ${table} WHERE id = ? FOR UPDATE`, [targetId]);
            if (!row) fail(404, 'Content not found');
            await connection.query(`UPDATE ${table} SET ${fields.map((key) => `${key} = ?`).join(', ')} WHERE id = ?`, [...fields.map((key) => req.body[key] ? 1 : 0), targetId]);
            return { details: { changes: Object.fromEntries(fields.map((key) => [key, req.body[key]])), reason: note(req.body.reason) } };
        });
        return reply(res, 200, 'Content updated');
    } catch (error) { return next(error); }
});

router.patch('/reports/:id', async (req, res, next) => {
    try {
        const targetId = id(req.params.id);
        const { action } = req.body;
        const internalNote = note(req.body.note);
        if (!targetId || !['dismiss', 'resolve', 'hide', 'warn', 'ban'].includes(action)) return reply(res, 400, 'Invalid report action');
        if (!internalNote) return reply(res, 400, 'An internal note is required');
        if (action === 'ban' && req.user.role !== 'admin') return reply(res, 403, 'Admin role required to ban users');
        await transaction(req, `report.${action}`, 'report', targetId, async (connection) => {
            const [[report]] = await connection.query('SELECT * FROM reports WHERE id = ? FOR UPDATE', [targetId]);
            if (!report) fail(404, 'Report not found');
            if (report.status !== 'pending') fail(409, 'This report has already been reviewed');
            const table = report.target_type === 'post' ? 'posts' : 'comments';
            const [[target]] = await connection.query(`SELECT user_id FROM ${table} WHERE id = ?`, [report.target_id]);
            if (!target && !['dismiss', 'resolve'].includes(action)) fail(404, 'Reported content no longer exists');
            if (action === 'hide') await connection.query(`UPDATE ${table} SET is_hidden = 1 WHERE id = ?`, [report.target_id]);
            if (action === 'ban') {
                if (target.user_id === req.user.id) fail(409, 'You cannot ban your own account');
                const [[author]] = await connection.query('SELECT role FROM users WHERE id = ? FOR UPDATE', [target.user_id]);
                if (author?.role === 'admin') fail(403, 'Admin accounts cannot be banned through reports');
                await connection.query("UPDATE users SET status = 'banned' WHERE id = ?", [target.user_id]);
            }
            if (action === 'warn') {
                await connection.query('INSERT INTO notifications (user_id, type, message, link) VALUES (?, ?, ?, ?)',
                    [target.user_id, 'warning', `A moderator reviewed your ${report.target_type}. Please follow community guidelines.`, report.target_type === 'post' ? `/posts/${report.target_id}` : null]);
            }
            await connection.query('UPDATE reports SET status = ?, reviewed_by = ? WHERE id = ?', [action === 'dismiss' ? 'dismissed' : 'resolved', req.user.id, targetId]);
            return { details: { action, note: internalNote, target_type: report.target_type, target_id: report.target_id, author_id: target?.user_id } };
        });
        return reply(res, 200, 'Report reviewed');
    } catch (error) { return next(error); }
});

router.get('/evaluations/:id/votes', async (req, res, next) => {
    try {
        const targetId = id(req.params.id);
        if (!targetId) return reply(res, 400, 'Invalid evaluation ID');
        const [votes] = await db.query('SELECT v.id, v.verdict, v.reason, v.created_at, u.username FROM votes v JOIN users u ON u.id = v.user_id WHERE v.post_id = ? ORDER BY v.id DESC', [targetId]);
        return reply(res, 200, 'Votes loaded', { votes });
    } catch (error) { return next(error); }
});

router.delete('/evaluations/:id/votes/:voteId', async (req, res, next) => {
    try {
        const postId = id(req.params.id), voteId = id(req.params.voteId), reason = note(req.body.reason);
        if (!postId || !voteId || !reason) return reply(res, 400, 'Vote and reason are required');
        await transaction(req, 'evaluation.vote.remove', 'vote', voteId, async (connection) => {
            const [[vote]] = await connection.query('SELECT id, user_id, post_id, verdict FROM votes WHERE id = ? AND post_id = ? FOR UPDATE', [voteId, postId]);
            if (!vote) fail(404, 'Vote not found');
            await connection.query('DELETE FROM votes WHERE id = ?', [voteId]);
            return { details: { ...vote, reason } };
        });
        return reply(res, 200, 'Vote removed');
    } catch (error) { return next(error); }
});

const catalog = {
    games: { table: 'games', required: ['title'], fields: ['title', 'genre', 'image_url', 'description'], text: ['title', 'genre', 'image_url', 'description'] },
    items: { table: 'items', required: ['game_id', 'name', 'type'], fields: ['game_id', 'name', 'type', 'price', 'image_url'], text: ['name', 'type', 'image_url'] },
    categories: { table: 'categories', required: ['name', 'type'], fields: ['name', 'type'], text: ['name', 'type'] },
    platforms: { table: 'platforms', required: ['name'], fields: ['name'], text: ['name'] },
};
const catalogLimits = { title: 150, genre: 50, image_url: 255, name: 150, type: 30, description: 10000 };
const references = {
    games: [['items', 'game_id'], ['posts', 'game_id'], ['wishlists', 'game_id'], ['expenses', 'game_id']],
    items: [['posts', 'item_id'], ['wishlists', 'item_id']],
    categories: [['posts', 'category_id']],
    platforms: [['expenses', 'platform_id']],
};
function catalogValues(config, input, creating) {
    const fields = config.fields.filter((field) => has(input, field));
    if (creating && config.required.some((field) => !fields.includes(field))) fail(400, 'Required catalog fields are missing');
    if (!fields.length) fail(400, 'No catalog fields provided');
    const values = fields.map((field) => {
        const value = input[field];
        if (field === 'game_id' && !id(value)) fail(400, 'Invalid game ID');
        if (field === 'price' && value != null && (!Number.isFinite(Number(value)) || Number(value) < 0)) fail(400, 'Invalid price');
        const max = field === 'name' && ['categories', 'platforms'].includes(config.table) ? 50 : catalogLimits[field];
        if (config.text.includes(field) && (typeof value !== 'string' || !value.trim() && config.required.includes(field) || value.length > max)) fail(400, `Invalid ${field}`);
        if (field === 'type' && config.table === 'categories' && !['post', 'item'].includes(value)) fail(400, 'Invalid category type');
        if (field === 'type' && config.table === 'items' && !['cosmetic', 'dlc', 'battle_pass', 'currency', 'other'].includes(value)) fail(400, 'Invalid item type');
        return config.text.includes(field) ? value.trim() : value;
    });
    return { fields, values };
}
router.post('/catalog/:type', adminOnly, async (req, res, next) => {
    try {
        const config = catalog[req.params.type];
        if (!config) return reply(res, 400, 'Invalid catalog type');
        const { fields, values } = catalogValues(config, req.body, true);
        const result = await transaction(req, 'catalog.create', req.params.type, null, async (connection) => {
            if (req.params.type === 'items') {
                const [[game]] = await connection.query('SELECT id FROM games WHERE id = ?', [req.body.game_id]);
                if (!game) fail(404, 'Game not found');
            }
            const [insert] = await connection.query(`INSERT INTO ${config.table} (${fields.join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`, values);
            return { id: insert.insertId, details: { id: insert.insertId, fields: Object.fromEntries(fields.map((field, index) => [field, values[index]])) } };
        });
        return reply(res, 201, 'Catalog entry created', { id: result.id });
    } catch (error) { return next(error); }
});
router.patch('/catalog/:type/:id', adminOnly, async (req, res, next) => {
    try {
        const config = catalog[req.params.type], targetId = id(req.params.id);
        if (!config || !targetId) return reply(res, 400, 'Invalid catalog entry');
        const { fields, values } = catalogValues(config, req.body, false);
        await transaction(req, 'catalog.update', req.params.type, targetId, async (connection) => {
            const [[row]] = await connection.query(`SELECT id FROM ${config.table} WHERE id = ? FOR UPDATE`, [targetId]);
            if (!row) fail(404, 'Catalog entry not found');
            if (req.params.type === 'items' && has(req.body, 'game_id')) {
                const [[game]] = await connection.query('SELECT id FROM games WHERE id = ?', [req.body.game_id]);
                if (!game) fail(404, 'Game not found');
            }
            await connection.query(`UPDATE ${config.table} SET ${fields.map((field) => `${field} = ?`).join(', ')} WHERE id = ?`, [...values, targetId]);
            return { details: { fields: Object.fromEntries(fields.map((field, index) => [field, values[index]])) } };
        });
        return reply(res, 200, 'Catalog entry updated');
    } catch (error) { return next(error); }
});
router.delete('/catalog/:type/:id', adminOnly, async (req, res, next) => {
    try {
        const config = catalog[req.params.type], targetId = id(req.params.id);
        if (!config || !targetId) return reply(res, 400, 'Invalid catalog entry');
        await transaction(req, 'catalog.delete', req.params.type, targetId, async (connection) => {
            for (const [table, field] of references[req.params.type]) {
                const [[count]] = await connection.query(`SELECT COUNT(*) AS total FROM ${table} WHERE ${field} = ?`, [targetId]);
                if (Number(count.total)) fail(409, `This entry is used by ${table}`);
            }
            const [result] = await connection.query(`DELETE FROM ${config.table} WHERE id = ?`, [targetId]);
            if (!result.affectedRows) fail(404, 'Catalog entry not found');
            return { details: {} };
        });
        return reply(res, 200, 'Catalog entry deleted');
    } catch (error) { return next(error); }
});

router.use((error, req, res, next) => {
    if (error.code === 'ER_DUP_ENTRY') return reply(res, 409, 'A catalog entry with that value already exists');
    if (error.code === 'ER_DATA_TOO_LONG' || error.code === 'ER_WARN_DATA_OUT_OF_RANGE') return reply(res, 400, 'A catalog value is too long or out of range');
    return next(error);
});

module.exports = router;
