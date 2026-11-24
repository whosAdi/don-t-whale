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
        const [signals] = await db.query(`
            SELECT COALESCE(g.title, w.custom_game_title, w.title) AS game,
                   SUM(CASE WHEN w.status = 'wishlist' THEN 1 ELSE 0 END) AS wishlists,
                   SUM(CASE WHEN w.status = 'purchased' THEN 1 ELSE 0 END) AS purchases,
                   AVG(e.regret_rating) AS average_regret
            FROM wishlists w LEFT JOIN games g ON g.id = w.game_id
            LEFT JOIN purchases p ON p.wishlist_id = w.id
            LEFT JOIN expenses e ON e.id = p.expense_id
            GROUP BY COALESCE(g.title, w.custom_game_title, w.title)
            ORDER BY wishlists DESC LIMIT 100`);
        return send(res, { signals });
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
