const db = require('../config/db');

const currentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const getMonthBounds = (month) => {
    const [year, monthNumber] = month.split('-').map(Number);
    const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1;
    const nextYear = monthNumber === 12 ? year + 1 : year;

    return {
        startDate: `${month}-01`,
        endDate: `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`,
    };
};

const getBudgetSummary = async (userId, month) => {
    const { startDate, endDate } = getMonthBounds(month);
    const [[budgetRows], [spendingRows]] = await Promise.all([
        db.query(
            'SELECT amount FROM budgets WHERE user_id = ? AND month = ? LIMIT 1',
            [userId, month]
        ),
        db.query(
            `SELECT COALESCE(SUM(amount), 0) AS spent, COUNT(*) AS expenseCount
             FROM expenses
             WHERE user_id = ? AND expense_date >= ? AND expense_date < ?`,
            [userId, startDate, endDate]
        ),
    ]);

    const budget = budgetRows.length ? Number(budgetRows[0].amount) : null;
    const spent = Number(spendingRows[0].spent);
    const percentUsed = budget && budget > 0 ? (spent / budget) * 100 : null;

    return {
        month,
        budget,
        spent,
        remaining: budget === null ? null : budget - spent,
        percentUsed,
        expenseCount: Number(spendingRows[0].expenseCount),
    };
};

exports.getCurrent = async (req, res, next) => {
    try {
        const month = req.query.month || currentMonth();
        const summary = await getBudgetSummary(req.user.id, month);
        return res.json({
            success: true,
            message: 'Monthly budget summary loaded',
            data: summary,
        });
    } catch (err) {
        return next(err);
    }
};

exports.setCurrent = async (req, res, next) => {
    let connection;

    try {
        const month = currentMonth();
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [rows] = await connection.query(
            'SELECT amount FROM budgets WHERE user_id = ? AND month = ? LIMIT 1 FOR UPDATE',
            [req.user.id, month]
        );

        if (rows.length) {
            await connection.query(
                'UPDATE budgets SET amount = ? WHERE user_id = ? AND month = ?',
                [req.body.amount, req.user.id, month]
            );
        } else {
            await connection.query(
                'INSERT INTO budgets (user_id, month, amount) VALUES (?, ?, ?)',
                [req.user.id, month, req.body.amount]
            );
        }

        await connection.commit();
        const summary = await getBudgetSummary(req.user.id, month);
        return res.json({
            success: true,
            message: 'Monthly budget saved',
            data: summary,
        });
    } catch (err) {
        if (connection) await connection.rollback();
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'The monthly budget changed at the same time; please retry',
                data: null,
            });
        }
        return next(err);
    } finally {
        if (connection) connection.release();
    }
};
