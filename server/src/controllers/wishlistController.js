const db = require('../config/db');

const WISHLIST_FIELDS = [
    'title',
    'game_id',
    'custom_game_title',
    'item_id',
    'custom_item_name',
    'target_price',
    'priority',
];

const wishlistSelect = `
    SELECT w.id, w.title, w.game_id,
           COALESCE(w.custom_game_title, g.title) AS game_title,
           w.item_id, COALESCE(w.custom_item_name, i.name) AS item_name,
           w.target_price, w.priority,
           w.status, w.created_at, e.id AS expense_id,
           e.amount AS purchase_amount, e.expense_date AS purchase_date,
           e.regret_rating, e.still_playing, p.mood
    FROM wishlists w
    LEFT JOIN games g ON g.id = w.game_id
    LEFT JOIN items i ON i.id = w.item_id
    LEFT JOIN purchases p ON p.wishlist_id = w.id AND p.user_id = w.user_id
    LEFT JOIN expenses e ON e.id = p.expense_id AND e.user_id = w.user_id`;

const itemMatchesGame = async (queryable, gameId, itemId) => {
    if (itemId == null) return true;
    if (gameId == null) return false;
    const [items] = await queryable.query(
        'SELECT id FROM items WHERE id = ? AND game_id = ?',
        [itemId, gameId]
    );
    return items.length > 0;
};

const response = (res, status, message, data) =>
    res.status(status).json({ success: status < 400, message, data });

exports.list = async (req, res, next) => {
    try {
        const [items] = await db.query(
            `${wishlistSelect}
             WHERE w.user_id = ?
             ORDER BY (w.status = 'wishlist') DESC,
                      FIELD(w.priority, 'high', 'medium', 'low'),
                      w.created_at DESC, w.id DESC`,
            [req.user.id]
        );
        const [[totals]] = await db.query(
            `SELECT COUNT(*) AS count,
                    COALESCE(SUM(target_price), 0) AS target_total
             FROM wishlists
             WHERE user_id = ? AND status = 'wishlist'`,
            [req.user.id]
        );

        return response(res, 200, 'Wishlist loaded', {
            items,
            totals: {
                count: Number(totals.count),
                target_total: Number(totals.target_total),
            },
        });
    } catch (err) {
        return next(err);
    }
};

exports.getOptions = async (req, res, next) => {
    try {
        const [[games], [items]] = await Promise.all([
            db.query('SELECT id, title FROM games ORDER BY title'),
            db.query('SELECT id, game_id, name, type, price FROM items ORDER BY name'),
        ]);
        return response(res, 200, 'Wishlist options loaded', { games, items });
    } catch (err) {
        return next(err);
    }
};

exports.create = async (req, res, next) => {
    try {
        if (!(await itemMatchesGame(db, req.body.game_id, req.body.item_id))) {
            return response(res, 400, 'The selected item must belong to the selected game', null);
        }

        const values = WISHLIST_FIELDS.map((field) => {
            if (field === 'custom_game_title' && req.body.game_id != null) return null;
            if (field === 'custom_item_name' && req.body.item_id != null) return null;
            return req.body[field] ?? null;
        });
        const [result] = await db.query(
            `INSERT INTO wishlists (user_id, ${WISHLIST_FIELDS.join(', ')})
             VALUES (?, ${WISHLIST_FIELDS.map(() => '?').join(', ')})`,
            [req.user.id, ...values]
        );
        const [items] = await db.query(
            `${wishlistSelect} WHERE w.id = ? AND w.user_id = ?`,
            [result.insertId, req.user.id]
        );
        return response(res, 201, 'Wishlist item added', { item: items[0] });
    } catch (err) {
        return next(err);
    }
};

exports.update = async (req, res, next) => {
    const updates = WISHLIST_FIELDS.filter((field) => req.body[field] !== undefined);
    if (
        Object.prototype.hasOwnProperty.call(req.body, 'game_id') &&
        !updates.includes('custom_game_title')
    ) {
        updates.push('custom_game_title');
    }
    if (
        Object.prototype.hasOwnProperty.call(req.body, 'item_id') &&
        !updates.includes('custom_item_name')
    ) {
        updates.push('custom_item_name');
    }
    if (!updates.length) {
        return response(res, 400, 'Provide at least one wishlist field to update', null);
    }

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT game_id, item_id, status FROM wishlists
             WHERE id = ? AND user_id = ? FOR UPDATE`,
            [req.params.id, req.user.id]
        );
        if (!rows.length) {
            await connection.rollback();
            return response(res, 404, 'Wishlist item not found', null);
        }
        if (rows[0].status !== 'wishlist') {
            await connection.rollback();
            return response(res, 409, 'Purchased wishlist items cannot be edited', null);
        }

        const gameId = Object.prototype.hasOwnProperty.call(req.body, 'game_id')
            ? req.body.game_id
            : rows[0].game_id;
        const itemId = Object.prototype.hasOwnProperty.call(req.body, 'item_id')
            ? req.body.item_id
            : rows[0].item_id;
        if (!(await itemMatchesGame(connection, gameId, itemId))) {
            await connection.rollback();
            return response(res, 400, 'The selected item must belong to the selected game', null);
        }

        const setSql = updates.map((field) => `${field} = ?`).join(', ');
        const values = updates.map((field) => {
            if (field === 'custom_game_title' && gameId != null) return null;
            if (field === 'custom_item_name' && itemId != null) return null;
            return req.body[field] ?? null;
        });
        await connection.query(
            `UPDATE wishlists SET ${setSql}
             WHERE id = ? AND user_id = ?`,
            [...values, req.params.id, req.user.id]
        );
        await connection.commit();

        const [updatedItems] = await db.query(
            `${wishlistSelect} WHERE w.id = ? AND w.user_id = ?`,
            [req.params.id, req.user.id]
        );
        return response(res, 200, 'Wishlist item updated', { item: updatedItems[0] });
    } catch (err) {
        if (connection) await connection.rollback();
        return next(err);
    } finally {
        if (connection) connection.release();
    }
};

exports.remove = async (req, res, next) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [rows] = await connection.query(
            'SELECT status FROM wishlists WHERE id = ? AND user_id = ? FOR UPDATE',
            [req.params.id, req.user.id]
        );
        if (!rows.length) {
            await connection.rollback();
            return response(res, 404, 'Wishlist item not found', null);
        }
        if (rows[0].status !== 'wishlist') {
            await connection.rollback();
            return response(res, 409, 'Purchased wishlist items cannot be removed', null);
        }

        await connection.query(
            'DELETE FROM wishlists WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );
        await connection.commit();
        return response(res, 200, 'Wishlist item removed', { id: Number(req.params.id) });
    } catch (err) {
        if (connection) await connection.rollback();
        return next(err);
    } finally {
        if (connection) connection.release();
    }
};

exports.markPurchased = async (req, res, next) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [rows] = await connection.query(
            `SELECT id, user_id, title, game_id, custom_game_title, target_price, status
             FROM wishlists
             WHERE id = ? AND user_id = ?
             FOR UPDATE`,
            [req.params.id, req.user.id]
        );
        const item = rows[0];
        if (!item) {
            await connection.rollback();
            return response(res, 404, 'Wishlist item not found', null);
        }
        if (item.status !== 'wishlist') {
            await connection.rollback();
            return response(res, 409, 'This wishlist item has already been purchased', null);
        }

        const [expenseResult] = await connection.query(
            `INSERT INTO expenses
                (user_id, game_id, title, type, amount, expense_date,
                 custom_game_title, notes, regret_rating, still_playing)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [
                req.user.id,
                item.game_id,
                item.title,
                req.body.expense_type,
                req.body.amount,
                req.body.purchase_date,
                item.custom_game_title,
                'Purchased from wishlist',
                req.body.regret_rating ?? null,
            ]
        );
        const [purchaseResult] = await connection.query(
            `INSERT INTO purchases (user_id, wishlist_id, expense_id, mood, regret_rating)
             VALUES (?, ?, ?, ?, ?)`,
            [
                req.user.id,
                item.id,
                expenseResult.insertId,
                req.body.mood ?? null,
                req.body.regret_rating ?? null,
            ]
        );
        await connection.query(
            `UPDATE wishlists SET status = 'purchased'
             WHERE id = ? AND user_id = ?`,
            [item.id, req.user.id]
        );
        await connection.commit();

        return response(res, 200, 'Purchase recorded and expense added', {
            wishlist_id: item.id,
            expense_id: expenseResult.insertId,
            purchase_id: purchaseResult.insertId,
            amount: Number(req.body.amount),
            expense_date: req.body.purchase_date,
        });
    } catch (err) {
        if (connection) await connection.rollback();
        return next(err);
    } finally {
        if (connection) connection.release();
    }
};

exports.updateCheckIn = async (req, res, next) => {
    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        const [[purchase]] = await connection.query(
            `SELECT p.id, p.expense_id FROM purchases p
             JOIN wishlists w ON w.id = p.wishlist_id
             WHERE w.id = ? AND w.user_id = ? FOR UPDATE`, [req.params.id, req.user.id]
        );
        if (!purchase) {
            await connection.rollback();
            return response(res, 404, 'Purchase not found', null);
        }
        await connection.query('UPDATE purchases SET regret_rating = ? WHERE id = ?', [req.body.regret_rating, purchase.id]);
        await connection.query('UPDATE expenses SET regret_rating = ?, still_playing = ? WHERE id = ? AND user_id = ?',
            [req.body.regret_rating, req.body.still_playing ? 1 : 0, purchase.expense_id, req.user.id]);
        await connection.commit();
        return response(res, 200, 'Check-in updated', { regret_rating: req.body.regret_rating, still_playing: req.body.still_playing });
    } catch (err) {
        if (connection) await connection.rollback();
        return next(err);
    } finally { if (connection) connection.release(); }
};
