const bcrypt = require('bcrypt');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const db = require('../config/db');

const avatarDirectory = path.resolve(__dirname, '../../uploads/avatars');

const publicFields = 'username, avatar, bio, preferred_platform';

const matchesImageSignature = (buffer, mimetype) => {
    if (mimetype === 'image/jpeg') {
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    if (mimetype === 'image/png') {
        return buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }

    if (mimetype === 'image/gif') {
        const signature = buffer.subarray(0, 6).toString('ascii');
        return signature === 'GIF87a' || signature === 'GIF89a';
    }

    if (mimetype === 'image/webp') {
        return (
            buffer.length >= 12 &&
            buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
            buffer.subarray(8, 12).toString('ascii') === 'WEBP'
        );
    }

    return false;
};

const removeOldAvatar = async (avatar) => {
    if (typeof avatar !== 'string' || !avatar.startsWith('/uploads/avatars/')) return;

    const filename = path.basename(avatar);
    try {
        await fs.unlink(path.join(avatarDirectory, filename));
    } catch (err) {
        if (err.code !== 'ENOENT') {
            console.error('Unable to remove previous avatar:', err);
        }
    }
};

exports.getOwnProfile = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `SELECT id, username, email, role, status, avatar, bio, preferred_platform
             FROM users WHERE id = ?`,
            [req.user.id]
        );

        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'Profile not found', data: null });
        }

        return res.json({ success: true, message: 'Profile loaded', data: { user: rows[0] } });
    } catch (err) {
        return next(err);
    }
};

exports.updateOwnProfile = async (req, res, next) => {
    const body = req.body || {};
    const allowedFields = {
        username: body.username,
        bio: body.bio,
        preferred_platform: body.preferred_platform,
    };
    const updates = Object.entries(allowedFields).filter(([, value]) => value !== undefined);

    if (!updates.length) {
        return res.status(400).json({
            success: false,
            message: 'Provide at least one profile field to update',
            data: null,
        });
    }

    try {
        const columns = updates.map(([column]) => `${column} = ?`).join(', ');
        const values = updates.map(([, value]) => value);
        values.push(req.user.id);

        await db.query(`UPDATE users SET ${columns} WHERE id = ?`, values);
        return exports.getOwnProfile(req, res, next);
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'That username is already in use',
                data: null,
            });
        }
        return next(err);
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            'SELECT password_hash FROM users WHERE id = ?',
            [req.user.id]
        );

        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'Profile not found', data: null });
        }

        const passwordMatches = await bcrypt.compare(req.body.currentPassword, rows[0].password_hash);
        if (!passwordMatches) {
            return res.status(400).json({
                success: false,
                message: 'Current password is incorrect',
                data: null,
            });
        }

        const passwordHash = await bcrypt.hash(req.body.newPassword, 10);
        await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [
            passwordHash,
            req.user.id,
        ]);

        return res.json({
            success: true,
            message: 'Password changed',
            data: null,
        });
    } catch (err) {
        return next(err);
    }
};

exports.updateAvatar = async (req, res, next) => {
    if (!req.file) {
        return res.status(400).json({ success: false, message: 'Choose an avatar image', data: null });
    }

    if (!matchesImageSignature(req.file.buffer, req.file.mimetype)) {
        return res.status(400).json({
            success: false,
            message: 'Avatar must be a valid JPEG, PNG, GIF, or WebP image',
            data: null,
        });
    }

    const extensionByMime = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/gif': 'gif',
        'image/webp': 'webp',
    };
    const filename = `${crypto.randomUUID()}.${extensionByMime[req.file.mimetype]}`;
    const avatar = `/uploads/avatars/${filename}`;
    const destination = path.join(avatarDirectory, filename);

    try {
        await fs.mkdir(avatarDirectory, { recursive: true });

        const [rows] = await db.query('SELECT avatar FROM users WHERE id = ?', [req.user.id]);
        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'Profile not found', data: null });
        }

        await fs.writeFile(destination, req.file.buffer, { flag: 'wx' });
        try {
            await db.query('UPDATE users SET avatar = ? WHERE id = ?', [avatar, req.user.id]);
        } catch (err) {
            await fs.unlink(destination);
            throw err;
        }

        await removeOldAvatar(rows[0].avatar);
        return res.json({
            success: true,
            message: 'Avatar updated',
            data: { avatar },
        });
    } catch (err) {
        return next(err);
    }
};

exports.getPublicProfile = async (req, res, next) => {
    try {
        const [rows] = await db.query(
            `SELECT ${publicFields}
             FROM users
             WHERE username = ? AND status = 'active'`,
            [req.params.username]
        );

        if (!rows.length) {
            return res.status(404).json({ success: false, message: 'User not found', data: null });
        }

        return res.json({ success: true, message: 'Public profile loaded', data: { user: rows[0] } });
    } catch (err) {
        return next(err);
    }
};
