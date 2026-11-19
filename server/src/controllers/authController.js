const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const signToken = (user) =>
    jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    });

exports.register = async (req, res, next) => {
    try {
        const { username, email, password } = req.body;

        const [existing] = await db.query(
            'SELECT id FROM users WHERE email = ? OR username = ?',
            [email, username]
        );
        if (existing.length) {
            return res.status(409).json({ success: false, message: 'Username or email already in use' });
        }

        const hash = await bcrypt.hash(password, 10);
        const [result] = await db.query(
            'INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)',
            [username, email, hash]
        );

        const user = { id: result.insertId, username, email, role: 'user' };
        res.status(201).json({ success: true, message: 'Registered', data: { token: signToken(user), user } });
    } catch (err) {
        next(err);
    }
};

exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        const user = rows[0];

        // Same message for both cases so attackers can't tell which emails exist
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }
        if (user.status !== 'active') {
            return res.status(403).json({ success: false, message: `Your account is ${user.status}` });
        }

        const safeUser = {
            id: user.id,
            username: user.username,
            email: user.email,
            role: user.role,
            avatar: user.avatar,
        };
        res.json({ success: true, message: 'Logged in', data: { token: signToken(user), user: safeUser } });
    } catch (err) {
        next(err);
    }
};

exports.me = async (req, res) => {
    res.json({ success: true, data: { user: req.user } });
};