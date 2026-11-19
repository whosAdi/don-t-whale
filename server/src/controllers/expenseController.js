const db = require('../config/db');

const EXPENSE_TYPES = ['game', 'in_game', 'subscription', 'dlc', 'cosmetic'];
const EXPENSE_FIELDS = [
    'title',
    'game_id',
    'custom_game_title',
    'type',
    'amount',
    'expense_date',
    'platform_id',
    'notes',
    'regret_rating',
    'still_playing',
];

const monthBounds = (month) => {
    const [year, monthNumber] = month.split('-').map(Number);
    const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
    const nextYear = monthNumber === 12 ? year + 1 : year;

    return {
        startDate: `${month}-01`,
        endDate: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`,
    };
};

const appendFilter = (where, values, fragment, value) => {
    if (value !== undefined && value !== '') {
        where.push(fragment);
        values.push(value);
    }
};

const expenseSelect = `
    SELECT e.id, e.title, e.game_id,
           COALESCE(e.custom_game_title, g.title) AS game_title, e.type,
           e.amount, e.expense_date, e.platform_id, p.name AS platform_name,
           e.notes, e.regret_rating, e.still_playing, e.created_at
    FROM expenses e
    LEFT JOIN games g ON g.id = e.game_id
    LEFT JOIN platforms p ON p.id = e.platform_id`;

exports.list = async (req, res, next) => {
    try {
        const where = ['e.user_id = ?'];
        const values = [req.user.id];
        const { month, type, game_id: gameId, game_name: gameName, platform_id: platformId } = req.query;

        if (month) {
            const { startDate, endDate } = monthBounds(month);
            where.push('e.expense_date >= ? AND e.expense_date < ?');
            values.push(startDate, endDate);
        }

        appendFilter(where, values, 'e.type = ?', type);
        appendFilter(where, values, 'e.game_id = ?', gameId);
        if (gameName) {
            where.push(`(e.custom_game_title = ? OR e.game_id IN
                        (SELECT id FROM games WHERE title = ?))`);
            values.push(gameName, gameName);
        }
        appendFilter(where, values, 'e.platform_id = ?', platformId);

        const whereSql = `WHERE ${where.join(' AND ')}`;
        const [[expenses], [totalsRows]] = await Promise.all([
            db.query(
                `${expenseSelect} ${whereSql} ORDER BY e.expense_date DESC, e.id DESC`,
                values
            ),
            db.query(
                `SELECT COUNT(*) AS count, COALESCE(SUM(e.amount), 0) AS amount
                 FROM expenses e ${whereSql}`,
                values
            ),
        ]);

        return res.json({
            success: true,
            message: 'Expenses loaded',
            data: {
                expenses,
                totals: {
                    count: Number(totalsRows[0].count),
                    amount: Number(totalsRows[0].amount),
                },
            },
        });
    } catch (err) {
        return next(err);
    }
};

exports.getOptions = async (req, res, next) => {
    try {
        const [[games], [platforms]] = await Promise.all([
            db.query('SELECT id, title FROM games ORDER BY title'),
            db.query('SELECT id, name FROM platforms ORDER BY name'),
        ]);

        return res.json({
            success: true,
            message: 'Expense options loaded',
            data: { games, platforms, types: EXPENSE_TYPES },
        });
    } catch (err) {
        return next(err);
    }
};

exports.getById = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `${expenseSelect} WHERE e.id = ? AND e.user_id = ?`,
            [req.params.id, req.user.id]
        );

        if (!rows.length) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found',
                data: null,
            });
        }

        return res.json({
            success: true,
            message: 'Expense loaded',
            data: { expense: rows[0] },
        });
    } catch (err) {
        return next(err);
    }
};

exports.create = async (req, res, next) => {
    try {
        const values = EXPENSE_FIELDS.map((field) => {
            if (field === 'custom_game_title' && req.body.game_id != null) return null;
            if (field === 'game_id' || field === 'custom_game_title' || field === 'platform_id' || field === 'notes' || field === 'regret_rating') {
                return req.body[field] ?? null;
            }
            if (field === 'still_playing') return req.body[field] ?? true;
            return req.body[field];
        });
        const placeholders = EXPENSE_FIELDS.map(() => '?').join(', ');

        const [result] = await db.query(
            `INSERT INTO expenses (user_id, ${EXPENSE_FIELDS.join(', ')})
             VALUES (?, ${placeholders})`,
            [req.user.id, ...values]
        );
        const [rows] = await db.query(
            `${expenseSelect} WHERE e.id = ? AND e.user_id = ?`,
            [result.insertId, req.user.id]
        );

        return res.status(201).json({
            success: true,
            message: 'Expense created',
            data: { expense: rows[0] },
        });
    } catch (err) {
        return next(err);
    }
};

exports.update = async (req, res, next) => {
    const updates = EXPENSE_FIELDS.filter((field) => req.body[field] !== undefined);
    if (
        Object.prototype.hasOwnProperty.call(req.body, 'game_id') &&
        !updates.includes('custom_game_title')
    ) updates.push('custom_game_title');
    if (!updates.length) {
        return res.status(400).json({
            success: false,
            message: 'Provide at least one expense field to update',
            data: null,
        });
    }

    try {
        const setSql = updates.map((field) => `${field} = ?`).join(', ');
        const values = updates.map((field) => {
            if (field === 'custom_game_title' && req.body.game_id != null) return null;
            return req.body[field] ?? null;
        });
        const [result] = await db.query(
            `UPDATE expenses SET ${setSql} WHERE id = ? AND user_id = ?`,
            [...values, req.params.id, req.user.id]
        );

        if (!result.affectedRows) {
            const [existing] = await db.query(
                'SELECT id FROM expenses WHERE id = ? AND user_id = ?',
                [req.params.id, req.user.id]
            );
            if (!existing.length) {
                return res.status(404).json({
                    success: false,
                    message: 'Expense not found',
                    data: null,
                });
            }
        }

        const [rows] = await db.query(
            `${expenseSelect} WHERE e.id = ? AND e.user_id = ?`,
            [req.params.id, req.user.id]
        );
        return res.json({
            success: true,
            message: 'Expense updated',
            data: { expense: rows[0] },
        });
    } catch (err) {
        return next(err);
    }
};

exports.remove = async (req, res, next) => {
    try {
        const [result] = await db.query(
            'DELETE FROM expenses WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: 'Expense not found',
                data: null,
            });
        }

        return res.json({
            success: true,
            message: 'Expense deleted',
            data: { id: Number(req.params.id) },
        });
    } catch (err) {
        return next(err);
    }
};
