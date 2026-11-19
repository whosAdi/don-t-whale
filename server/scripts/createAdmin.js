// Run once: node scripts/createAdmin.js
require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('../src/config/db');

(async () => {
    const hash = await bcrypt.hash('Admin12345!', 10);
    await db.query(
        `INSERT INTO users (username, email, password_hash, role)
     VALUES ('admin', 'admin@dontwhale.com', ?, 'admin')
     ON DUPLICATE KEY UPDATE role = 'admin'`,
        [hash]
    );
    console.log('Admin ready -> admin@dontwhale.com / Admin12345!  (change this password!)');
    process.exit();
})();