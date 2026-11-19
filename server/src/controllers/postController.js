const db = require('../config/db');

const POST_TYPES = ['discussion', 'evaluation'];
const WRITABLE_FIELDS = [
    'type',
    'title',
    'body',
    'category_id',
    'game_id',
    'custom_game_title',
    'item_id',
    'custom_item_name',
    'price',
];
const NULLABLE_FIELDS = [
    'category_id', 'game_id', 'custom_game_title', 'item_id', 'custom_item_name', 'price',
];

// The single ? inside postSelect is the liked_by_me user id — always bind
// req.user.id as the first parameter, then the WHERE values, then LIMIT/OFFSET.
const postSelect = `
    SELECT p.id, p.user_id, p.type, p.title, p.body, p.category_id,
           c.name AS category_name, p.game_id,
           COALESCE(p.custom_game_title, g.title) AS game_title,
           p.item_id, COALESCE(p.custom_item_name, i.name) AS item_name, p.price,
           p.is_pinned, p.is_locked, p.created_at, p.updated_at,
           u.username AS author_username, u.avatar AS author_avatar,
           (SELECT COUNT(*) FROM likes l
            WHERE l.target_type = 'post' AND l.target_id = p.id) AS like_count,
           (SELECT COUNT(*) FROM comments cm
            WHERE cm.post_id = p.id AND cm.is_hidden = 0) AS comment_count,
           EXISTS(SELECT 1 FROM likes lm
                  WHERE lm.target_type = 'post' AND lm.target_id = p.id
                    AND lm.user_id = ?) AS liked_by_me,
           (SELECT COUNT(*) FROM votes vb
            WHERE vb.post_id = p.id AND vb.verdict = 'buy') AS vote_buy_count,
           (SELECT COUNT(*) FROM votes vw
            WHERE vw.post_id = p.id AND vw.verdict = 'wait') AS vote_wait_count,
           (SELECT COUNT(*) FROM votes vs
            WHERE vs.post_id = p.id AND vs.verdict = 'save') AS vote_save_count,
           (SELECT v.verdict FROM votes v
            WHERE v.post_id = p.id AND v.user_id = ? LIMIT 1) AS user_vote,
           (SELECT v.reason FROM votes v
            WHERE v.post_id = p.id AND v.user_id = ? LIMIT 1) AS user_vote_reason
    FROM posts p
    JOIN users u ON u.id = p.user_id
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN games g ON g.id = p.game_id
    LEFT JOIN items i ON i.id = p.item_id`;

const findPost = async (postId, userId) => {
    const [rows] = await db.query(
        `${postSelect} WHERE p.id = ? AND p.is_hidden = 0`,
        [userId, userId, userId, postId]
    );
    return rows[0] || null;
};

const likeCount = async (postId) => {
    const [[row]] = await db.query(
        "SELECT COUNT(*) AS total FROM likes WHERE target_type = 'post' AND target_id = ?",
        [postId]
    );
    return Number(row.total);
};

exports.list = async (req, res, next) => {
    try {
        const {
            category_id: categoryId,
            q,
            sort = 'newest',
        } = req.query;
        // mysql2 rejects string values in LIMIT/OFFSET — coerce explicitly
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(Math.max(1, Number(req.query.limit) || 10), 50);

        const where = ['p.is_hidden = 0'];
        const values = [];

        if (categoryId !== undefined && categoryId !== '') {
            where.push('p.category_id = ?');
            values.push(categoryId);
        }
        if (q) {
            where.push('(p.title LIKE ? OR p.body LIKE ?)');
            const like = `%${q}%`;
            values.push(like, like);
        }

        const whereSql = `WHERE ${where.join(' AND ')}`;
        const orderSql =
            sort === 'popular'
                ? 'ORDER BY p.is_pinned DESC, like_count DESC, p.created_at DESC, p.id DESC'
                : 'ORDER BY p.is_pinned DESC, p.created_at DESC, p.id DESC';

        const [[countRow]] = await db.query(
            `SELECT COUNT(*) AS total FROM posts p ${whereSql}`,
            values
        );
        const total = Number(countRow.total);
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(Math.max(1, page), totalPages);
        const offset = (safePage - 1) * limit;

        const [posts] = await db.query(
            `${postSelect} ${whereSql} ${orderSql} LIMIT ? OFFSET ?`,
            [req.user.id, req.user.id, req.user.id, ...values, limit, offset]
        );

        return res.json({
            success: true,
            message: 'Posts loaded',
            data: {
                posts,
                pagination: {
                    page: safePage,
                    limit,
                    total,
                    totalPages,
                },
            },
        });
    } catch (err) {
        return next(err);
    }
};

exports.getMeta = async (req, res, next) => {
    try {
        const [categories] = await db.query(
            "SELECT id, name FROM categories WHERE type = 'post' ORDER BY name"
        );
        const [games] = await db.query('SELECT id, title FROM games ORDER BY title');
        const [items] = await db.query(
            'SELECT id, game_id, name, type, price FROM items ORDER BY name'
        );
        return res.json({
            success: true,
            message: 'Post filters loaded',
            data: { categories, games, items },
        });
    } catch (err) {
        return next(err);
    }
};

exports.getById = async (req, res, next) => {
    try {
        const post = await findPost(req.params.id, req.user.id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }
        return res.json({
            success: true,
            message: 'Post loaded',
            data: { post },
        });
    } catch (err) {
        return next(err);
    }
};

exports.create = async (req, res, next) => {
    try {
        if (
            (req.body.type || 'discussion') === 'evaluation' &&
            (!req.body.game_id && !req.body.item_id && !req.body.custom_game_title && !req.body.custom_item_name || req.body.price === undefined || req.body.price === null)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Evaluations need a game or item and a price',
                data: null,
            });
        }

        if (req.body.game_id && req.body.item_id) {
            const [items] = await db.query(
                'SELECT id FROM items WHERE id = ? AND game_id = ?',
                [req.body.item_id, req.body.game_id]
            );
            if (!items.length) {
                return res.status(400).json({
                    success: false,
                    message: 'The selected item does not belong to the selected game',
                    data: null,
                });
            }
        }

        const [result] = await db.query(
            `INSERT INTO posts (user_id, ${WRITABLE_FIELDS.join(', ')})
             VALUES (?, ${WRITABLE_FIELDS.map(() => '?').join(', ')})`,
            [
                req.user.id,
                req.body.type || 'discussion',
                req.body.title,
                req.body.body,
                ...NULLABLE_FIELDS.map((field) => {
                    if (field === 'custom_game_title' && req.body.game_id != null) return null;
                    if (field === 'custom_item_name' && req.body.item_id != null) return null;
                    return req.body[field] ?? null;
                }),
            ]
        );

        const post = await findPost(result.insertId, req.user.id);
        return res.status(201).json({
            success: true,
            message: 'Post created',
            data: { post },
        });
    } catch (err) {
        return next(err);
    }
};

exports.update = async (req, res, next) => {
    const updates = WRITABLE_FIELDS.filter((field) => req.body[field] !== undefined);
    if (
        Object.prototype.hasOwnProperty.call(req.body, 'game_id') &&
        !updates.includes('custom_game_title')
    ) updates.push('custom_game_title');
    if (
        Object.prototype.hasOwnProperty.call(req.body, 'item_id') &&
        !updates.includes('custom_item_name')
    ) updates.push('custom_item_name');
    if (!updates.length) {
        return res.status(400).json({
            success: false,
            message: 'Provide at least one post field to update',
            data: null,
        });
    }

    try {
        const [existingPosts] = await db.query(
            `SELECT type, game_id, custom_game_title, item_id, custom_item_name, price
             FROM posts WHERE id = ? AND user_id = ? AND is_hidden = 0`,
            [req.params.id, req.user.id]
        );
        if (!existingPosts.length) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }

        const existingPost = existingPosts[0];
        const nextValues = {
            type: Object.prototype.hasOwnProperty.call(req.body, 'type')
                ? req.body.type
                : existingPost.type,
            game_id: Object.prototype.hasOwnProperty.call(req.body, 'game_id')
                ? req.body.game_id
                : existingPost.game_id,
            custom_game_title: Object.prototype.hasOwnProperty.call(req.body, 'custom_game_title')
                ? req.body.custom_game_title
                : existingPost.custom_game_title,
            item_id: Object.prototype.hasOwnProperty.call(req.body, 'item_id')
                ? req.body.item_id
                : existingPost.item_id,
            custom_item_name: Object.prototype.hasOwnProperty.call(req.body, 'custom_item_name')
                ? req.body.custom_item_name
                : existingPost.custom_item_name,
            price: Object.prototype.hasOwnProperty.call(req.body, 'price')
                ? req.body.price
                : existingPost.price,
        };
        if (
            nextValues.type === 'evaluation' &&
            (!nextValues.game_id && !nextValues.item_id && !nextValues.custom_game_title && !nextValues.custom_item_name || nextValues.price === null)
        ) {
            return res.status(400).json({
                success: false,
                message: 'Evaluations need a game or item and a price',
                data: null,
            });
        }
        if (nextValues.game_id && nextValues.item_id) {
            const [items] = await db.query(
                'SELECT id FROM items WHERE id = ? AND game_id = ?',
                [nextValues.item_id, nextValues.game_id]
            );
            if (!items.length) {
                return res.status(400).json({
                    success: false,
                    message: 'The selected item does not belong to the selected game',
                    data: null,
                });
            }
        }

        const setSql = updates.map((field) => `${field} = ?`).join(', ');
        const values = updates.map((field) => {
            if (field === 'custom_game_title' && nextValues.game_id != null) return null;
            if (field === 'custom_item_name' && nextValues.item_id != null) return null;
            return NULLABLE_FIELDS.includes(field) ? req.body[field] ?? null : req.body[field];
        });

        const [result] = await db.query(
            `UPDATE posts SET ${setSql} WHERE id = ? AND user_id = ?`,
            [...values, req.params.id, req.user.id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }

        const post = await findPost(req.params.id, req.user.id);
        return res.json({
            success: true,
            message: 'Post updated',
            data: { post },
        });
    } catch (err) {
        return next(err);
    }
};

exports.remove = async (req, res, next) => {
    try {
        const [existing] = await db.query(
            'SELECT id FROM posts WHERE id = ? AND user_id = ?',
            [req.params.id, req.user.id]
        );
        if (!existing.length) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }

        // likes has no FK to posts — clean up manually.
        // comments and votes cascade via FK.
        await db.query(
            "DELETE FROM likes WHERE target_type = 'post' AND target_id = ?",
            [req.params.id]
        );
        await db.query('DELETE FROM posts WHERE id = ?', [req.params.id]);

        return res.json({
            success: true,
            message: 'Post deleted',
            data: { id: Number(req.params.id) },
        });
    } catch (err) {
        return next(err);
    }
};

exports.like = async (req, res, next) => {
    try {
        const post = await findPost(req.params.id, req.user.id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }

        const [existing] = await db.query(
            "SELECT id FROM likes WHERE user_id = ? AND target_type = 'post' AND target_id = ?",
            [req.user.id, req.params.id]
        );
        if (existing.length) {
            return res.json({
                success: true,
                message: 'Post already liked',
                data: { liked: true, likeCount: await likeCount(req.params.id) },
            });
        }

        await db.query(
            "INSERT INTO likes (user_id, target_type, target_id) VALUES (?, 'post', ?)",
            [req.user.id, req.params.id]
        );

        return res.json({
            success: true,
            message: 'Post liked',
            data: { liked: true, likeCount: await likeCount(req.params.id) },
        });
    } catch (err) {
        return next(err);
    }
};

exports.unlike = async (req, res, next) => {
    try {
        const post = await findPost(req.params.id, req.user.id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }

        await db.query(
            "DELETE FROM likes WHERE user_id = ? AND target_type = 'post' AND target_id = ?",
            [req.user.id, req.params.id]
        );

        return res.json({
            success: true,
            message: 'Post unliked',
            data: { liked: false, likeCount: await likeCount(req.params.id) },
        });
    } catch (err) {
        return next(err);
    }
};

exports.vote = async (req, res, next) => {
    try {
        const post = await findPost(req.params.id, req.user.id);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }
        if (post.type !== 'evaluation') {
            return res.status(400).json({
                success: false,
                message: 'Only evaluation posts accept votes',
                data: null,
            });
        }

        await db.query(
            `INSERT INTO votes (post_id, user_id, verdict, reason)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE verdict = VALUES(verdict), reason = VALUES(reason)`,
            [req.params.id, req.user.id, req.body.verdict, req.body.reason ?? null]
        );

        const [[breakdown]] = await db.query(
            `SELECT
                COALESCE(SUM(verdict = 'buy'), 0) AS buy,
                COALESCE(SUM(verdict = 'wait'), 0) AS wait,
                COALESCE(SUM(verdict = 'save'), 0) AS save,
                COUNT(*) AS total
             FROM votes WHERE post_id = ?`,
            [req.params.id]
        );

        return res.json({
            success: true,
            message: 'Vote saved',
            data: {
                vote: {
                    verdict: req.body.verdict,
                    reason: req.body.reason ?? null,
                },
                breakdown: {
                    buy: Number(breakdown.buy),
                    wait: Number(breakdown.wait),
                    save: Number(breakdown.save),
                    total: Number(breakdown.total),
                },
            },
        });
    } catch (err) {
        return next(err);
    }
};
