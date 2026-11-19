const router = require('express').Router();
const { body, param, query } = require('express-validator');
const auth = require('../middleware/auth');
const db = require('../config/db');
const validate = require('../middleware/validate');
const expenseController = require('../controllers/expenseController');

const expenseTypes = ['game', 'in_game', 'subscription', 'dlc', 'cosmetic'];
const validMonth = (value) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
        throw new Error('Month must use YYYY-MM format');
    }
    return true;
};
const validDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

const referenceExists = (table) => async (value) => {
    if (value === null || value === undefined || value === '') return true;
    const [rows] = await db.query(
        'SELECT id FROM ?? WHERE id = ? LIMIT 1',
        [table, value]
    );
    if (!rows.length) throw new Error(`${table === 'games' ? 'Game' : 'Platform'} not found`);
    return true;
};

const optionalReference = (field, table) =>
    body(field)
        .optional({ nullable: true })
        .isInt({ min: 1 })
        .withMessage(`${field} must be a positive ID`)
        .bail()
        .toInt()
        .custom(referenceExists(table));

const customGameRule = () =>
    body('custom_game_title')
        .optional({ nullable: true })
        .isString()
        .withMessage('Custom game title must be text')
        .bail()
        .trim()
        .isLength({ max: 150 })
        .withMessage('Custom game title must be 150 characters or fewer');

const createRules = [
    body('title')
        .isString()
        .withMessage('Title is required')
        .bail()
        .trim()
        .isLength({ min: 1, max: 150 })
        .withMessage('Title must be 1-150 characters'),
    body('type').isIn(expenseTypes).withMessage('Invalid expense type'),
    body('amount')
        .isFloat({ gt: 0 })
        .withMessage('Amount must be greater than zero')
        .toFloat(),
    body('expense_date')
        .custom(validDate)
        .withMessage('Expense date must be a valid YYYY-MM-DD date'),
    optionalReference('game_id', 'games'),
    customGameRule(),
    optionalReference('platform_id', 'platforms'),
    body('notes')
        .optional({ nullable: true })
        .isString()
        .withMessage('Notes must be text')
        .bail()
        .isLength({ max: 5000 })
        .withMessage('Notes must be 5000 characters or fewer')
        .trim(),
    body('regret_rating')
        .optional({ nullable: true })
        .isInt({ min: 1, max: 5 })
        .withMessage('Regret rating must be between 1 and 5')
        .toInt(),
    body('still_playing')
        .optional()
        .isBoolean()
        .withMessage('Still playing must be true or false')
        .toBoolean(),
];

const updateRules = [
    body('title')
        .optional()
        .isString()
        .withMessage('Title must be text')
        .bail()
        .trim()
        .isLength({ min: 1, max: 150 })
        .withMessage('Title must be 1-150 characters'),
    body('type').optional().isIn(expenseTypes).withMessage('Invalid expense type'),
    body('amount')
        .optional()
        .isFloat({ gt: 0 })
        .withMessage('Amount must be greater than zero')
        .toFloat(),
    body('expense_date')
        .optional()
        .custom(validDate)
        .withMessage('Expense date must be a valid YYYY-MM-DD date'),
    optionalReference('game_id', 'games'),
    customGameRule(),
    optionalReference('platform_id', 'platforms'),
    body('notes')
        .optional({ nullable: true })
        .isString()
        .withMessage('Notes must be text')
        .bail()
        .isLength({ max: 5000 })
        .withMessage('Notes must be 5000 characters or fewer')
        .trim(),
    body('regret_rating')
        .optional({ nullable: true })
        .isInt({ min: 1, max: 5 })
        .withMessage('Regret rating must be between 1 and 5')
        .toInt(),
    body('still_playing')
        .optional()
        .isBoolean()
        .withMessage('Still playing must be true or false')
        .toBoolean(),
];

router.use(auth);

router.get(
    '/',
    [
        query('month').optional().custom(validMonth),
        query('type').optional().isIn(expenseTypes).withMessage('Invalid expense type'),
        query('game_id').optional().isInt({ min: 1 }).withMessage('Invalid game ID').toInt(),
        query('game_name').optional().isString().trim().isLength({ max: 150 }).withMessage('Game name is too long'),
        query('platform_id').optional().isInt({ min: 1 }).withMessage('Invalid platform ID').toInt(),
    ],
    validate,
    expenseController.list
);
router.get('/options', expenseController.getOptions);
router.get('/:id', [param('id').isInt({ min: 1 }).toInt()], validate, expenseController.getById);
router.post('/', createRules, validate, expenseController.create);
router.patch(
    '/:id',
    [param('id').isInt({ min: 1 }).toInt(), ...updateRules],
    validate,
    expenseController.update
);
router.delete('/:id', [param('id').isInt({ min: 1 }).toInt()], validate, expenseController.remove);

module.exports = router;
