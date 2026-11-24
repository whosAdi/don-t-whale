const router = require('express').Router();
const { body, param } = require('express-validator');
const auth = require('../middleware/auth');
const db = require('../config/db');
const validate = require('../middleware/validate');
const wishlistController = require('../controllers/wishlistController');

const priorities = ['low', 'medium', 'high'];
const expenseTypes = ['game', 'in_game', 'subscription', 'dlc', 'cosmetic'];
const validDate = (value) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
    new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;

const optionalReference = (field, table) =>
    body(field)
        .optional({ nullable: true })
        .isInt({ min: 1 })
        .withMessage(`${field} must be a positive ID`)
        .bail()
        .toInt()
        .custom(async (value) => {
            const [rows] = await db.query(
                'SELECT id FROM ?? WHERE id = ? LIMIT 1',
                [table, value]
            );
            if (!rows.length) throw new Error(`${table === 'games' ? 'Game' : 'Item'} not found`);
            return true;
        });

const titleRule = (required) => {
    const rule = body('title');
    if (!required) rule.optional();
    return rule
        .isString()
        .withMessage('Title must be text')
        .bail()
        .trim()
        .isLength({ min: 1, max: 150 })
        .withMessage('Title must be 1-150 characters');
};

const targetPriceRule = () =>
    body('target_price')
        .optional({ nullable: true })
        .isFloat({ min: 0 })
        .withMessage('Target price must be zero or greater')
        .toFloat();

const customTextRule = (field) =>
    body(field)
        .optional({ nullable: true })
        .isString()
        .withMessage(`${field} must be text`)
        .bail()
        .trim()
        .isLength({ max: 150 })
        .withMessage(`${field} must be 150 characters or fewer`);

const priorityRule = () =>
    body('priority')
        .optional()
        .isIn(priorities)
        .withMessage('Priority must be low, medium, or high');

const createRules = [
    titleRule(true),
    optionalReference('game_id', 'games'),
    customTextRule('custom_game_title'),
    optionalReference('item_id', 'items'),
    customTextRule('custom_item_name'),
    targetPriceRule(),
    priorityRule(),
];

const updateRules = [
    titleRule(false),
    optionalReference('game_id', 'games'),
    customTextRule('custom_game_title'),
    optionalReference('item_id', 'items'),
    customTextRule('custom_item_name'),
    targetPriceRule(),
    priorityRule(),
];

const idRule = () =>
    param('id').isInt({ min: 1 }).withMessage('Invalid wishlist item ID').toInt();

router.use(auth);

router.get('/', wishlistController.list);
router.get('/options', wishlistController.getOptions);
router.post('/', createRules, validate, wishlistController.create);
router.patch('/:id', [idRule(), ...updateRules], validate, wishlistController.update);
router.delete('/:id', [idRule()], validate, wishlistController.remove);
router.post(
    '/:id/purchase',
    [
        idRule(),
        body('amount')
            .isFloat({ gt: 0 })
            .withMessage('Purchase amount must be greater than zero')
            .toFloat(),
        body('purchase_date')
            .custom(validDate)
            .withMessage('Purchase date must be a valid YYYY-MM-DD date'),
        body('expense_type')
            .isIn(expenseTypes)
            .withMessage('Invalid expense type'),
        body('mood')
            .optional({ nullable: true })
            .isString()
            .withMessage('Mood must be text')
            .bail()
            .trim()
            .isLength({ max: 30 })
            .withMessage('Mood must be 30 characters or fewer'),
        body('regret_rating')
            .optional({ nullable: true })
            .isInt({ min: 1, max: 5 })
            .withMessage('Regret rating must be between 1 and 5')
            .toInt(),
    ],
    validate,
    wishlistController.markPurchased
);
router.patch('/:id/check-in', [
    idRule(),
    body('regret_rating').exists().withMessage('Regret rating is required').bail().custom((value) => value === null || Number.isInteger(value) && value >= 1 && value <= 5).withMessage('Regret rating must be 1–5 or null'),
    body('still_playing').isBoolean({ strict: true }).withMessage('Still playing must be true or false'),
], validate, wishlistController.updateCheckIn);

module.exports = router;
