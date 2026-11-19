// 404 for unknown routes
exports.notFound = (req, res) => {
    res.status(404).json({ success: false, message: 'Route not found', data: null });
};

// Central error handler: keeps every error response in the same shape.
// 5xx details stay in the server log; clients get a friendly message.
exports.errorHandler = (err, req, res, next) => {
    console.error(err);
    const status = err.status || 500;
    res.status(status).json({
        success: false,
        message: status >= 500 ? 'Internal server error' : err.message || 'Server error',
        data: null,
    });
};