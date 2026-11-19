const router = require('express').Router();
const db = require('../../config/db');

// Every route here is already protected in app.js by auth + requireRole.
// Test endpoint; replace with the real dashboard later.
router.get('/stats', async (req, res, next) => {
    try {
        const [[users]] = await db.query('SELECT COUNT(*) AS total FROM users');
        const [[posts]] = await db.query('SELECT COUNT(*) AS total FROM posts');
        const [[reports]] = await db.query("SELECT COUNT(*) AS total FROM reports WHERE status = 'pending'");
        res.json({
            success: true,
            data: { totalUsers: users.total, totalPosts: posts.total, pendingReports: reports.total },
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;