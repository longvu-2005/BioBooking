const { verifyToken } = require("../utils/jwt");

const authenticate = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Authorization token is missing or malformed."
        });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Authorization token is missing."
        });
    }

    try {
        const decoded = verifyToken(token);
        req.user = {
            id: decoded.id,
            email: decoded.email,
            role: decoded.role
        };
        return next();
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Token has expired."
            });
        }

        if (error.name === "JsonWebTokenError") {
            return res.status(401).json({
                success: false,
                message: "Invalid token."
            });
        }

        return next(error);
    }
};

module.exports = {
    authenticate
};
