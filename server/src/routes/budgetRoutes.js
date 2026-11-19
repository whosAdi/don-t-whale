const router = require('express').Router();
const { body, query } = require('express-validator');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const budgetController = require('../controllers/budgetController');

const validMonth = (value) => {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
        throw new Error('Month must use YYYY-MM format');
    }
    return true;
};

router.get(
    '/current',
    auth,
    [query('month').optional().custom(validMonth)],
    validate,
    budgetController.getCurrent
);

router.put(
    '/current',
    auth,
    [
        body('amount')
            .isFloat({ gt: 0 })
            .withMessage('Budget amount must be greater than zero')
            .toFloat(),
    ],
    validate,
    budgetController.setCurrent
);

module.exports = router;
