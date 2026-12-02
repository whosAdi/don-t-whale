const router = require('express').Router();
const db = require('../../config/db');
router.use(require('./actions'));

// Every route here is already protected in app.js by auth + requireRole.
// Test endpoint; replace with the real dashboard later.
router.get('/stats', async (req, res, next) => {
    try {
        const [[[users]], [[newUsers]], [[posts]], [[reports]], [[spending]], [votes]] = await Promise.all([
            db.query('SELECT COUNT(*) AS total FROM users'),
            db.query('SELECT COUNT(*) AS total FROM users WHERE created_at >= NOW() - INTERVAL 7 DAY'),
            db.query('SELECT COUNT(*) AS total FROM posts'),
            db.query("SELECT COUNT(*) AS total FROM reports WHERE status = 'pending'"),
            db.query('SELECT COALESCE(SUM(amount), 0) AS total FROM expenses'),
            db.query('SELECT verdict, COUNT(*) AS total FROM votes GROUP BY verdict'),
        ]);
        res.json({
            success: true,
            data: {
                totalUsers: Number(users.total), newUsers: Number(newUsers.total),
                totalPosts: Number(posts.total), pendingReports: Number(reports.total),
                trackedSpending: Number(spending.total),
                votes: Object.fromEntries(votes.map((row) => [row.verdict, Number(row.total)])),
            },
        });
    } catch (err) {
        next(err);
    }
});

const send = (res, data) => res.json({ success: true, data });

router.get('/users', async (req, res, next) => {
    try {
        const [users] = await db.query(
            'SELECT id, username, email, role, status FROM users ORDER BY id DESC LIMIT 200'
        );
        return send(res, { users });
    } catch (err) { return next(err); }
});

router.get('/moderation', async (req, res, next) => {
    try {
        const [[posts], [comments]] = await Promise.all([
            db.query(`SELECT p.id, p.title, p.body, p.is_pinned, p.is_locked, p.is_hidden,
                             p.created_at, u.username AS author
                      FROM posts p JOIN users u ON u.id = p.user_id
                      ORDER BY p.id DESC LIMIT 100`),
            db.query(`SELECT c.id, c.body, c.is_hidden, c.created_at,
                             u.username AS author, p.title AS post_title
                      FROM comments c JOIN users u ON u.id = c.user_id
                      JOIN posts p ON p.id = c.post_id
                      ORDER BY c.id DESC LIMIT 100`),
        ]);
        return send(res, { posts, comments });
    } catch (err) { return next(err); }
});

router.get('/reports', async (req, res, next) => {
    try {
        const [reports] = await db.query(`SELECT r.*, reporter.username AS reporter_name,
          author.username AS author_name, author.id AS author_id,
          CASE WHEN r.target_type = 'post' THEN p.title ELSE LEFT(c.body, 100) END AS target_summary
          FROM reports r JOIN users reporter ON reporter.id = r.reporter_id
          LEFT JOIN posts p ON r.target_type = 'post' AND p.id = r.target_id
          LEFT JOIN comments c ON r.target_type = 'comment' AND c.id = r.target_id
          LEFT JOIN users author ON author.id = COALESCE(p.user_id, c.user_id)
          ORDER BY r.id DESC LIMIT 100`);
        return send(res, { reports });
    } catch (err) { return next(err); }
});

router.get('/evaluations', async (req, res, next) => {
    try {
        const [evaluations] = await db.query(`
            SELECT p.id, p.title, p.is_hidden, p.created_at,
                   COALESCE(g.title, p.custom_game_title, p.title) AS item,
                   SUM(CASE WHEN v.verdict = 'buy' THEN 1 ELSE 0 END) AS buy,
                   SUM(CASE WHEN v.verdict = 'wait' THEN 1 ELSE 0 END) AS wait,
                   SUM(CASE WHEN v.verdict = 'save' THEN 1 ELSE 0 END) AS save
            FROM posts p LEFT JOIN games g ON g.id = p.game_id
            LEFT JOIN votes v ON v.post_id = p.id
            WHERE p.type = 'evaluation'
            GROUP BY p.id, p.title, p.is_hidden, p.created_at, g.title, p.custom_game_title
            ORDER BY p.id DESC LIMIT 100`);
        return send(res, { evaluations });
    } catch (err) { return next(err); }
});

router.get('/catalog', async (req, res, next) => {
    try {
        const [[games], [items], [categories], [platforms]] = await Promise.all([
            db.query('SELECT id, title, genre, image_url, description FROM games ORDER BY title LIMIT 200'),
            db.query('SELECT id, game_id, name, type, price, image_url FROM items ORDER BY name LIMIT 200'),
            db.query('SELECT id, name, type FROM categories ORDER BY name LIMIT 200'),
            db.query('SELECT id, name FROM platforms ORDER BY name LIMIT 200'),
        ]);
        return send(res, { games, items, categories, platforms });
    } catch (err) { return next(err); }
});

router.get('/signals', async (req, res, next) => {
    try {
        const [[signals], [wishlists], [purchases]] = await Promise.all([
            db.query(`
                SELECT game, SUM(wishlists) AS wishlists, SUM(purchases) AS purchases,
                       SUM(rating_total) / NULLIF(SUM(rating_count), 0) AS average_regret
                FROM (
                    SELECT COALESCE(g.title, w.custom_game_title, w.title) AS game,
                           1 AS wishlists, 0 AS purchases, 0 AS rating_total, 0 AS rating_count
                    FROM wishlists w LEFT JOIN games g ON g.id = w.game_id
                    WHERE w.status = 'wishlist'
                    UNION ALL
                    SELECT COALESCE(g.title, e.custom_game_title, e.title) AS game,
                           0 AS wishlists, 1 AS purchases,
                           COALESCE(e.regret_rating, 0) AS rating_total,
                           IF(e.regret_rating IS NULL, 0, 1) AS rating_count
                    FROM expenses e LEFT JOIN games g ON g.id = e.game_id
                ) records GROUP BY game ORDER BY wishlists DESC LIMIT 100`),
            db.query(`SELECT w.id, u.username, COALESCE(g.title, w.custom_game_title, w.title) AS game,
                             w.title, w.target_price, w.status
                      FROM wishlists w LEFT JOIN users u ON u.id = w.user_id
                      LEFT JOIN games g ON g.id = w.game_id
                      ORDER BY w.created_at DESC, w.id DESC`),
            db.query(`SELECT e.id, u.username, e.title, COALESCE(g.title, e.custom_game_title, e.title) AS game,
                             e.amount, p.mood, e.expense_date AS purchased_at
                      FROM expenses e LEFT JOIN users u ON u.id = e.user_id
                      LEFT JOIN games g ON g.id = e.game_id
                      LEFT JOIN purchases p ON p.expense_id = e.id
                      ORDER BY e.expense_date DESC, e.id DESC`),
        ]);
        return send(res, { signals, mostWishlisted: signals.filter((row) => Number(row.wishlists) > 0).slice(0, 5), wishlists, purchases });
    } catch (err) { return next(err); }
});

router.get('/analytics', async (req, res, next) => {
    try {
        const [[growth], [games], [spending]] = await Promise.all([
            db.query(`SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS total
                      FROM users GROUP BY DATE_FORMAT(created_at, '%Y-%m')
                      ORDER BY month DESC LIMIT 12`),
            db.query(`SELECT COALESCE(g.title, p.custom_game_title) AS title, COUNT(*) AS posts
                      FROM posts p LEFT JOIN games g ON g.id = p.game_id
                      WHERE COALESCE(g.title, p.custom_game_title) IS NOT NULL
                      GROUP BY COALESCE(g.title, p.custom_game_title)
                      ORDER BY posts DESC LIMIT 10`),
            db.query(`SELECT COALESCE(SUM(amount), 0) AS total FROM expenses`),
        ]);
        return send(res, { growth: growth.reverse(), games, spending: Number(spending[0].total) });
    } catch (err) { return next(err); }
});

router.get('/audit', async (req, res, next) => {
    try {
        const [entries] = await db.query(`
            SELECT a.*, u.username AS admin_name FROM audit_logs a
            LEFT JOIN users u ON u.id = a.admin_id
            ORDER BY a.id DESC LIMIT 200`);
        return send(res, { entries });
    } catch (err) { return next(err); }
});

module.exports = router;
