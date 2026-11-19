const router = require('express').Router();
const { body } = require('express-validator');
const rateLimit = require('express-rate-limit');
const validate = require('../middleware/validate');
const auth = require('../middleware/auth');
const { register, login, me } = require('../controllers/authController');

// Limit login attempts: 10 per 15 minutes per IP
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { success: false, message: 'Too many attempts, try again later' },
});

router.post(
    '/register',
    [
        body('username').trim().isLength({ min: 3, max: 30 }).withMessage('Username must be 3-30 characters'),
        body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
        body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    ],
    validate,
    register
);

router.post(
    '/login',
    loginLimiter,
    [body('email').isEmail().normalizeEmail(), body('password').notEmpty()],
    validate,
    login
);

router.get('/me', auth, me);

module.exports = router;