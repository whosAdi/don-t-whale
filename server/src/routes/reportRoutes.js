const router = require('express').Router();
const auth = require('../middleware/auth');
const db = require('../config/db');

router.use(auth);
router.post('/', async (req, res, next) => {
    try {
        const { target_type: type, target_id: rawId, reason: rawReason } = req.body;
        const targetId = Number(rawId);
        const reason = typeof rawReason === 'string' ? rawReason.trim() : '';
        if (!['post', 'comment'].includes(type) || !Number.isSafeInteger(targetId) || targetId < 1 || reason.length < 3 || reason.length > 500) {
            return res.status(400).json({ success: false, message: 'Choose content and provide a reason (3–500 characters)' });
        }
        const table = type === 'post' ? 'posts' : 'comments';
        const [[target]] = await db.query(`SELECT user_id, is_hidden FROM ${table} WHERE id = ?`, [targetId]);
        if (!target || target.is_hidden) return res.status(404).json({ success: false, message: 'Content not found' });
        if (target.user_id === req.user.id) return res.status(409).json({ success: false, message: 'You cannot report your own content' });
        const [[duplicate]] = await db.query("SELECT id FROM reports WHERE reporter_id = ? AND target_type = ? AND target_id = ? AND status = 'pending' LIMIT 1", [req.user.id, type, targetId]);
        if (duplicate) return res.status(409).json({ success: false, message: 'You already have a pending report for this content' });
        const [result] = await db.query('INSERT INTO reports (reporter_id, target_type, target_id, reason, status) VALUES (?, ?, ?, ?, ?)', [req.user.id, type, targetId, reason, 'pending']);
        return res.status(201).json({ success: true, message: 'Report submitted', data: { id: result.insertId } });
    } catch (error) { return next(error); }
});
module.exports = router;
