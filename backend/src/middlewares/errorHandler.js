const SAFE_APP_CODES = new Set([
    "ACCOUNT_DISABLED",
    "SERVICE_UNAVAILABLE",
    "SESSION_CONFLICT",
    "OTP_IN_PROGRESS",
    "ASSET_IN_USE",
    "INVALID_ASSET_REFERENCE",
    "DRAFT_VERSION_CONFLICT",
    "PUBLISHED_VERSION_CONFLICT",
    "BUSINESS_TYPE_TRANSITION_BLOCKED",
    "CATEGORY_HAS_ITEMS",
    "MODULE_DISABLED",
    "TABLE_CODE_DUPLICATE",
    "TABLE_IN_USE",
    "NO_AVAILABLE_TABLE",
    "RESERVATION_STATUS_CONFLICT",
    "RATE_LIMITED",
    "AI_PROVIDER_NOT_CONFIGURED",
    "AI_INVALID_API_KEY",
    "AI_QUOTA_EXCEEDED",
    "AI_RATE_LIMITED",
    "AI_TIMEOUT",
    "AI_NETWORK_ERROR",
    "AI_PROVIDER_UNAVAILABLE",
    "AI_INVALID_RESPONSE",
    "AI_JSON_PARSE_ERROR",
    "AI_SAFETY_BLOCKED",
    "AI_INPUT_TOO_LARGE",
    "AI_UNSUPPORTED_PROVIDER",
    "INVALID_PROFILE_ID",
    "PROFILE_NOT_FOUND",
    "PROFILE_ACCESS_DENIED"
]);

const ALLOWED_LEGACY_CLIENT_STATUSES = new Set([400, 401, 403, 404, 409, 429]);

const hasDriverOrLibraryProps = (err) =>
    Boolean(
        err?.code ||
        err?.errno ||
        err?.sqlState ||
        err?.number ||
        err?.type ||
        err?.response ||
        err?.precedingErrors ||
        err?.originalError
    );

const isControlledOperationalError = (err) => {
    if (!err || typeof err !== "object") {
        return false;
    }

    if (err.name !== "Error" || hasDriverOrLibraryProps(err)) {
        return false;
    }

    const isAllowedStatus =
        (Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode <= 499) ||
        err.statusCode === 503 ||
        err.statusCode === 504;

    if (!isAllowedStatus) {
        return false;
    }

    if (err.isOperational === true) {
        return true;
    }

    if (ALLOWED_LEGACY_CLIENT_STATUSES.has(err.statusCode)) {
        return true;
    }

    return err.statusCode === 503 && err.message === "Email service is not configured on the server.";
};

const notFoundHandler = (req, res) => {
    res.status(404).json({
        success: false,
        message: `Route not found: ${req.method} ${req.originalUrl}`
    });
};

const errorHandler = (err, req, res, next) => {
    console.error("Unhandled server error:", err);

    if (err?.type === "entity.parse.failed") {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON payload."
        });
    }

    if (!isControlledOperationalError(err)) {
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }

    const response = {
        success: false,
        message: err.message || "Internal server error"
    };

    if (typeof err.appCode === "string" && SAFE_APP_CODES.has(err.appCode)) {
        response.code = err.appCode;
    }

    if (err.field) {
        response.field = err.field;
    }

    return res.status(err.statusCode).json(response);
};

module.exports = { notFoundHandler, errorHandler };
