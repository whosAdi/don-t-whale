require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const db = require('./config/db');
const auth = require('./middleware/auth');
const requireRole = require('./middleware/requireRole');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(helmet({ crossOriginResourcePolicy: false })); // allows images from /uploads
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(morgan('dev'));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

app.get('/api/health', async (req, res, next) => {
    try {
        await db.query('SELECT 1');
        res.json({ success: true, message: 'API and database are running' });
    } catch (err) {
        next(err);
    }
});

// User routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/profile', require('./routes/profileRoutes'));
app.use('/api/budget', require('./routes/budgetRoutes'));
app.use('/api/expenses', require('./routes/expenseRoutes'));
app.use('/api/wishlist', require('./routes/wishlistRoutes'));
app.use('/api/posts', require('./routes/postRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/reports', require('./routes/reportRoutes'));

// Admin routes: role check happens here, once, for everything under /api/admin
app.use('/api/admin', auth, requireRole('admin', 'moderator'), require('./routes/admin'));

app.use(notFound);
app.use(errorHandler);

if (require.main === module) {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}
module.exports = app;
