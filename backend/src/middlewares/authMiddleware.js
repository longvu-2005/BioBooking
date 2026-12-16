const { sql, getPool } = require("../config/database");
const { verifyToken } = require("../utils/jwt");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CONNECTION_ERROR_CODES = new Set([
    "ESOCKET",
    "ECONNREFUSED",
    "ECONNRESET",
    "ENOTOPEN",
    "EINSTLOOKUP",
    "ELOGIN",
    "ECONNCLOSED",
    "ECLOSING",
    "ECONNECTING"
]);

const isDbConnectionError = (error) => {
    if (!error || typeof error !== "object") {
        return false;
    }

    if (error instanceof sql.ConnectionError || error.name === "ConnectionError") {
        return true;
    }

    if (error instanceof sql.RequestError || error.name === "RequestError") {
        return false;
    }

    return typeof error.code === "string" && CONNECTION_ERROR_CODES.has(error.code);
};

const authenticate = async (req, res, next) => {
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

    let decoded;
    try {
        decoded = verifyToken(token);
    } catch (error) {
        if (error.name === "TokenExpiredError") {
            return res.status(401).json({
                success: false,
                message: "Token has expired."
            });
        }

        if (error.name === "JsonWebTokenError" || error.name === "NotBeforeError") {
            return res.status(401).json({
                success: false,
                message: "Invalid token."
            });
        }

        return next(error);
    }

    if (
        !decoded ||
        typeof decoded.id !== "string" ||
        !UUID_REGEX.test(decoded.id) ||
        !Number.isInteger(decoded.sessionVersion) ||
        decoded.sessionVersion < 1
    ) {
        return res.status(401).json({
            success: false,
            message: "Invalid token."
        });
    }

    let accountResult;
    try {
        const pool = await getPool();
        accountResult = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, decoded.id)
            .query(`
                SELECT Id, Email, Role, IsActive, SessionVersion
                FROM dbo.Accounts
                WHERE Id = @Id
            `);
    } catch (error) {
        if (isDbConnectionError(error)) {
            console.error("Database connection error during authentication:", error.message);
            return res.status(503).json({
                success: false,
                code: "SERVICE_UNAVAILABLE",
                message: "Hệ thống tạm thời gián đoạn kết nối cơ sở dữ liệu. Vui lòng thử lại sau."
            });
        }

        return next(error);
    }

    if (accountResult.recordset.length === 0) {
        return res.status(401).json({
            success: false,
            message: "Invalid session."
        });
    }

    const account = accountResult.recordset[0];

    if (!account.IsActive) {
        return res.status(403).json({
            success: false,
            code: "ACCOUNT_DISABLED",
            message: "Account is disabled."
        });
    }

    const dbSessionVersion = Number(account.SessionVersion);
    if (!Number.isInteger(dbSessionVersion) || dbSessionVersion < 1) {
        return next(new Error("Invalid account session version."));
    }

    if (decoded.sessionVersion !== dbSessionVersion) {
        return res.status(401).json({
            success: false,
            message: "Session has expired. Please log in again."
        });
    }

    req.user = {
        id: account.Id,
        email: account.Email,
        role: account.Role,
        sessionVersion: dbSessionVersion
    };

    return next();
};

module.exports = {
    authenticate
};
