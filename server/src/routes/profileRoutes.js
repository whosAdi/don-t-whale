const router = require('express').Router();
const { body, param } = require('express-validator');
const auth = require('../middleware/auth');
const avatarUpload = require('../middleware/avatarUpload');
const validate = require('../middleware/validate');
const profileController = require('../controllers/profileController');

const handleAvatarUpload = (req, res, next) => {
    avatarUpload.single('avatar')(req, res, (err) => {
        if (!err) return next();

        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
                success: false,
                message: 'Avatar image must be 5 MB or smaller',
                data: null,
            });
        }

        if (err.name === 'MulterError') {
            return res.status(400).json({
                success: false,
                message: 'Upload one image using the "avatar" field',
                data: null,
            });
        }

        return next(err);
    });
};

router.get('/me', auth, profileController.getOwnProfile);

router.patch(
    '/me',
    auth,
    [
        body('username')
            .optional()
            .isString()
            .withMessage('Username must be text')
            .bail()
            .trim()
            .isLength({ min: 3, max: 30 })
            .withMessage('Username must be 3-30 characters'),
        body('bio')
            .optional({ nullable: true })
            .isString()
            .withMessage('Bio must be text')
            .bail()
            .trim()
            .isLength({ max: 500 })
            .withMessage('Bio must be 500 characters or fewer'),
        body('preferred_platform')
            .optional({ nullable: true })
            .isString()
            .withMessage('Preferred platform must be text')
            .bail()
            .trim()
            .isLength({ max: 100 })
            .withMessage('Preferred platform must be 100 characters or fewer'),
    ],
    validate,
    profileController.updateOwnProfile
);

router.post('/me/avatar', auth, handleAvatarUpload, profileController.updateAvatar);

router.patch(
    '/me/password',
    auth,
    [
        body('currentPassword')
            .isString()
            .withMessage('Current password is required')
            .bail()
            .notEmpty()
            .withMessage('Current password is required'),
        body('newPassword')
            .isString()
            .withMessage('New password is required')
            .bail()
            .isLength({ min: 8 })
            .withMessage('New password must be at least 8 characters'),
    ],
    validate,
    profileController.changePassword
);

router.get(
    '/:username',
    [param('username').trim().isLength({ min: 3, max: 30 }).withMessage('Invalid username')],
    validate,
    profileController.getPublicProfile
);

module.exports = router;
