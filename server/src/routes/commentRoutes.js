const router = require('express').Router({ mergeParams: true });
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const commentController = require('../controllers/commentController');

const commentParams = [
    param('postId').isInt({ min: 1 }).withMessage('Invalid post ID').toInt(),
];
const commentIdParam = [
    ...commentParams,
    param('commentId').isInt({ min: 1 }).withMessage('Invalid comment ID').toInt(),
];

router.get('/', commentParams, validate, commentController.list);
router.post(
    '/',
    [
        ...commentParams,
        body('body')
            .isString()
            .withMessage('Comment is required')
            .bail()
            .trim()
            .isLength({ min: 1, max: 5000 })
            .withMessage('Comment must be 1-5000 characters'),
        body('parent_id')
            .optional({ nullable: true })
            .isInt({ min: 1 })
            .withMessage('Parent comment ID must be a positive integer')
            .toInt(),
    ],
    validate,
    commentController.create
);
router.patch(
    '/:commentId',
    [
        ...commentIdParam,
        body('body')
            .isString()
            .withMessage('Comment is required')
            .bail()
            .trim()
            .isLength({ min: 1, max: 5000 })
            .withMessage('Comment must be 1-5000 characters'),
    ],
    validate,
    commentController.update
);
router.delete('/:commentId', commentIdParam, validate, commentController.remove);
router.post('/:commentId/like', commentIdParam, validate, commentController.like);
router.delete('/:commentId/like', commentIdParam, validate, commentController.unlike);

module.exports = router;
