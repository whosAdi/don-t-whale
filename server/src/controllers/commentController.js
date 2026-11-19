const db = require('../config/db');

const findVisiblePost = async (postId) => {
    const [rows] = await db.query(
        'SELECT id, is_locked FROM posts WHERE id = ? AND is_hidden = 0',
        [postId]
    );
    return rows[0] || null;
};

const commentSelect = `
    SELECT c.id, c.post_id, c.user_id,
           CASE WHEN parent.id IS NULL THEN NULL ELSE c.parent_id END AS parent_id,
           c.body, c.created_at, u.username AS author_username, u.avatar AS author_avatar,
           (SELECT COUNT(*) FROM likes l
            WHERE l.target_type = 'comment' AND l.target_id = c.id) AS like_count,
           EXISTS(SELECT 1 FROM likes lm
                  WHERE lm.target_type = 'comment' AND lm.target_id = c.id
                    AND lm.user_id = ?) AS liked_by_me
    FROM comments c
    JOIN users u ON u.id = c.user_id
    JOIN posts p ON p.id = c.post_id AND p.is_hidden = 0
    LEFT JOIN comments parent ON parent.id = c.parent_id AND parent.is_hidden = 0`;

const getComment = async (postId, commentId, userId) => {
    const [rows] = await db.query(
        `${commentSelect}
         WHERE c.post_id = ? AND c.id = ? AND c.is_hidden = 0`,
        [userId, postId, commentId]
    );
    return rows[0] || null;
};

exports.list = async (req, res, next) => {
    try {
        const post = await findVisiblePost(req.params.postId);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }

        const [comments] = await db.query(
            `${commentSelect}
             WHERE c.post_id = ? AND c.is_hidden = 0
             ORDER BY c.created_at ASC, c.id ASC`,
            [req.user.id, req.params.postId]
        );

        return res.json({
            success: true,
            message: 'Comments loaded',
            data: {
                comments,
                post: { id: post.id, is_locked: Boolean(post.is_locked) },
            },
        });
    } catch (err) {
        return next(err);
    }
};

exports.create = async (req, res, next) => {
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [posts] = await connection.query(
            'SELECT id, is_locked FROM posts WHERE id = ? AND is_hidden = 0 FOR UPDATE',
            [req.params.postId]
        );
        const post = posts[0];
        if (!post) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }
        if (post.is_locked) {
            await connection.rollback();
            return res.status(423).json({
                success: false,
                message: 'This post is locked and cannot receive new comments',
                data: null,
            });
        }

        const parentId = req.body.parent_id ?? null;
        if (parentId !== null) {
            const [parentRows] = await connection.query(
                `SELECT id FROM comments
                 WHERE id = ? AND post_id = ? AND is_hidden = 0`,
                [parentId, req.params.postId]
            );
            if (!parentRows.length) {
                await connection.rollback();
                return res.status(400).json({
                    success: false,
                    message: 'Reply target is not a visible comment on this post',
                    data: null,
                });
            }
        }

        const [result] = await connection.query(
            'INSERT INTO comments (post_id, user_id, parent_id, body) VALUES (?, ?, ?, ?)',
            [req.params.postId, req.user.id, parentId, req.body.body]
        );
        await connection.commit();
        const comment = await getComment(req.params.postId, result.insertId, req.user.id);

        return res.status(201).json({
            success: true,
            message: parentId === null ? 'Comment added' : 'Reply added',
            data: { comment },
        });
    } catch (err) {
        if (connection) await connection.rollback();
        return next(err);
    } finally {
        if (connection) connection.release();
    }
};

exports.update = async (req, res, next) => {
    try {
        const post = await findVisiblePost(req.params.postId);
        if (!post) {
            return res.status(404).json({
                success: false,
                message: 'Post not found',
                data: null,
            });
        }

        const [result] = await db.query(
            `UPDATE comments
             SET body = ?
             WHERE id = ? AND post_id = ? AND user_id = ? AND is_hidden = 0`,
            [req.body.body, req.params.commentId, req.params.postId, req.user.id]
        );

        if (!result.affectedRows) {
            const [existing] = await db.query(
                `SELECT id FROM comments
                 WHERE id = ? AND post_id = ? AND user_id = ? AND is_hidden = 0`,
                [req.params.commentId, req.params.postId, req.user.id]
            );
            if (!existing.length) {
                return res.status(404).json({
                    success: false,
                    message: 'Comment not found',
                    data: null,
                });
            }
        }

        const comment = await getComment(req.params.postId, req.params.commentId, req.user.id);
        return res.json({
            success: true,
            message: 'Comment updated',
            data: { comment },
        });
    } catch (err) {
        return next(err);
    }
};

exports.remove = async (req, res, next) => {
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const [owned] = await connection.query(
            `SELECT id FROM comments
             WHERE id = ? AND post_id = ? AND user_id = ?`,
            [req.params.commentId, req.params.postId, req.user.id]
        );
        if (!owned.length) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: 'Comment not found',
                data: null,
            });
        }

        const [allPostComments] = await connection.query(
            'SELECT id, parent_id FROM comments WHERE post_id = ?',
            [req.params.postId]
        );
        const children = new Map();
        for (const comment of allPostComments) {
            if (comment.parent_id === null) continue;
            const parentId = Number(comment.parent_id);
            if (!children.has(parentId)) children.set(parentId, []);
            children.get(parentId).push(Number(comment.id));
        }

        const subtreeIds = [Number(req.params.commentId)];
        for (let index = 0; index < subtreeIds.length; index += 1) {
            subtreeIds.push(...(children.get(subtreeIds[index]) || []));
        }

        await connection.query(
            "DELETE FROM likes WHERE target_type = 'comment' AND target_id IN (?)",
            [subtreeIds]
        );
        await connection.query(
            'DELETE FROM comments WHERE id = ? AND post_id = ? AND user_id = ?',
            [req.params.commentId, req.params.postId, req.user.id]
        );
        await connection.commit();

        return res.json({
            success: true,
            message: 'Comment deleted',
            data: { id: Number(req.params.commentId) },
        });
    } catch (err) {
        if (connection) await connection.rollback();
        return next(err);
    } finally {
        if (connection) connection.release();
    }
};

exports.like = async (req, res, next) => {
    try {
        const comment = await getComment(req.params.postId, req.params.commentId, req.user.id);
        if (!comment) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found',
                data: null,
            });
        }

        await db.query(
            "INSERT INTO likes (user_id, target_type, target_id) VALUES (?, 'comment', ?)",
            [req.user.id, req.params.commentId]
        );

        const [[count]] = await db.query(
            "SELECT COUNT(*) AS total FROM likes WHERE target_type = 'comment' AND target_id = ?",
            [req.params.commentId]
        );
        return res.json({
            success: true,
            message: 'Comment liked',
            data: { liked: true, likeCount: Number(count.total) },
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            const [[count]] = await db.query(
                "SELECT COUNT(*) AS total FROM likes WHERE target_type = 'comment' AND target_id = ?",
                [req.params.commentId]
            );
            return res.json({
                success: true,
                message: 'Comment already liked',
                data: { liked: true, likeCount: Number(count.total) },
            });
        }
        return next(err);
    }
};

exports.unlike = async (req, res, next) => {
    try {
        const comment = await getComment(req.params.postId, req.params.commentId, req.user.id);
        if (!comment) {
            return res.status(404).json({
                success: false,
                message: 'Comment not found',
                data: null,
            });
        }

        await db.query(
            `DELETE FROM likes
             WHERE user_id = ? AND target_type = 'comment' AND target_id = ?`,
            [req.user.id, req.params.commentId]
        );
        const [[count]] = await db.query(
            "SELECT COUNT(*) AS total FROM likes WHERE target_type = 'comment' AND target_id = ?",
            [req.params.commentId]
        );

        return res.json({
            success: true,
            message: 'Comment unliked',
            data: { liked: false, likeCount: Number(count.total) },
        });
    } catch (err) {
        return next(err);
    }
};
