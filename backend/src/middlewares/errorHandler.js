const notFoundHandler = (req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
};

const errorHandler = (err, req, res, next) => {
    console.error("Unhandled server error:", err);

    const statusCode = err.statusCode || 500;
    const response = {
        success: false,
        message: err.message || "Internal server error"
    };

    if (err.field) {
        response.field = err.field;
    }

    res.status(statusCode).json(response);
};

module.exports = { notFoundHandler, errorHandler };
