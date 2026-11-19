const router = require('express').Router();
const { body, param, query } = require('express-validator');
const auth = require('../middleware/auth');
const db = require('../config/db');
const validate = require('../middleware/validate');
const postController = require('../controllers/postController');

const POST_TYPES = ['discussion', 'evaluation'];

const referenceExists = (table, extraWhere = '') => async (value) => {
    if (value === null || value === undefined || value === '') return true;
    const [rows] = await db.query(
        `SELECT id FROM ?? WHERE id = ? ${extraWhere} LIMIT 1`,
        [table, value]
    );
    if (!rows.length) throw new Error('Referenced record not found');
    return true;
};

const optionalReference = (field, table, extraWhere = '') =>
    body(field)
        .optional({ nullable: true })
        .isInt({ min: 1 })
        .withMessage(`${field} must be a positive ID`)
        .bail()
        .toInt()
        .custom(referenceExists(table, extraWhere));

const customTextRule = (field) =>
    body(field)
        .optional({ nullable: true })
        .isString()
        .withMessage(`${field} must be text`)
        .bail()
        .trim()
        .isLength({ max: 150 })
        .withMessage(`${field} must be 150 characters or fewer`);

const sharedRules = [
    body('type')
        .optional()
        .isIn(POST_TYPES)
        .withMessage('Type must be discussion or evaluation'),
    optionalReference('category_id', 'categories', "AND type = 'post'"),
    optionalReference('game_id', 'games'),
    customTextRule('custom_game_title'),
    optionalReference('item_id', 'items'),
    customTextRule('custom_item_name'),
    body('price')
        .optional({ nullable: true })
        .isFloat({ min: 0 })
        .withMessage('Price must be zero or greater')
        .toFloat(),
];

const createRules = [
    body('title')
        .isString()
        .withMessage('Title is required')
        .bail()
        .trim()
        .isLength({ min: 3, max: 200 })
        .withMessage('Title must be 3-200 characters'),
    body('body')
        .isString()
        .withMessage('Body is required')
        .bail()
        .trim()
        .isLength({ min: 1, max: 10000 })
        .withMessage('Body must be 1-10000 characters'),
    ...sharedRules,
];

const updateRules = [
    body('title')
        .optional()
        .isString()
        .withMessage('Title must be text')
        .bail()
        .trim()
        .isLength({ min: 3, max: 200 })
        .withMessage('Title must be 3-200 characters'),
    body('body')
        .optional()
        .isString()
        .withMessage('Body must be text')
        .bail()
        .trim()
        .isLength({ min: 1, max: 10000 })
        .withMessage('Body must be 1-10000 characters'),
    ...sharedRules,
];

const idParam = [param('id').isInt({ min: 1 }).toInt()];
const voteRules = [
    body('verdict').isIn(['buy', 'wait', 'save']).withMessage('Vote must be buy, wait, or save'),
    body('reason')
        .optional({ nullable: true })
        .isString()
        .withMessage('Vote reason must be text')
        .bail()
        .isLength({ max: 500 })
        .withMessage('Vote reason must be 500 characters or fewer')
        .trim(),
];

router.use(auth);
router.use('/:postId/comments', require('./commentRoutes'));

router.get(
    '/',
    [
        query('category_id').optional().isInt({ min: 1 }).withMessage('Invalid category ID').toInt(),
        query('q').optional().isString().trim().isLength({ max: 100 }).withMessage('Search is too long'),
        query('sort').optional().isIn(['newest', 'popular']).withMessage('Sort must be newest or popular'),
        query('page').optional().isInt({ min: 1 }).withMessage('Invalid page').toInt(),
        query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1-50').toInt(),
    ],
    validate,
    postController.list
);
router.get('/meta', postController.getMeta);
router.get('/:id', idParam, validate, postController.getById);
router.post('/', createRules, validate, postController.create);
router.patch('/:id', [...idParam, ...updateRules], validate, postController.update);
router.delete('/:id', idParam, validate, postController.remove);
router.post('/:id/like', idParam, validate, postController.like);
router.delete('/:id/like', idParam, validate, postController.unlike);
router.put('/:id/vote', [...idParam, ...voteRules], validate, postController.vote);

module.exports = router;
