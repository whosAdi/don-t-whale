const router = require('express').Router();
const auth = require('../middleware/auth');
const db = require('../config/db');

router.use(auth);
router.get('/', async (req, res, next) => {
    try {
        const [[replies], [notices]] = await Promise.all([db.query(`
            SELECT c.id, c.post_id, c.created_at, p.title AS post_title,
                   u.username AS author
            FROM comments c JOIN posts p ON p.id = c.post_id
            JOIN users u ON u.id = c.user_id
            WHERE p.user_id = ? AND c.user_id <> ? AND c.is_hidden = 0
            ORDER BY c.id DESC LIMIT 30`, [req.user.id, req.user.id]),
        db.query('SELECT id, type, message AS body, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 30', [req.user.id])]);
        res.json({ success: true, data: { replies, notices } });
    } catch (err) { next(err); }
});
router.patch('/:id/read', async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ success: false, message: 'Invalid notification ID' });
        const [result] = await db.query('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [id, req.user.id]);
        if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Notification not found' });
        return res.json({ success: true, data: { id } });
    } catch (err) { return next(err); }
});

module.exports = router;
