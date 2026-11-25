const db = require('../config/db');

// Call this inside every admin action
module.exports = async (adminId, action, targetType = null, targetId = null, details = null, connection = db) => {
    await connection.query(
        'INSERT INTO audit_logs (admin_id, action, target_type, target_id, details) VALUES (?, ?, ?, ?, ?)',
        [adminId, action, targetType, targetId, details ? JSON.stringify(details) : null]
    );
};
