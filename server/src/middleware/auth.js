const jwt = require('jsonwebtoken');
const db = require('../config/db');

// Verifies the JWT, then loads the user fresh from the DB
// so role changes and bans take effect immediately.
module.exports = async (req, res, next) => {
    try {
        const header = req.headers.authorization || '';
        const token = header.startsWith('Bearer ') ? header.slice(7) : null;
        if (!token) {
            return res.status(401).json({ success: false, message: 'Not authenticated' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const [rows] = await db.query(
            'SELECT id, username, email, role, status, avatar, bio, preferred_platform FROM users WHERE id = ?',
            [decoded.id]
        );
        const user = rows[0];

        if (!user) {
            return res.status(401).json({ success: false, message: 'User not found' });
        }
        if (user.status !== 'active') {
            return res.status(403).json({ success: false, message: `Account is ${user.status}` });
        }

        req.user = user;
        next();
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Invalid or expired token' });
    }
};