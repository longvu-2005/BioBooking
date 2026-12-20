const AI_ERROR_CODES = Object.freeze({
    AI_PROVIDER_NOT_CONFIGURED: "AI_PROVIDER_NOT_CONFIGURED",
    AI_INVALID_API_KEY: "AI_INVALID_API_KEY",
    AI_QUOTA_EXCEEDED: "AI_QUOTA_EXCEEDED",
    AI_RATE_LIMITED: "AI_RATE_LIMITED",
    AI_TIMEOUT: "AI_TIMEOUT",
    AI_NETWORK_ERROR: "AI_NETWORK_ERROR",
    AI_PROVIDER_UNAVAILABLE: "AI_PROVIDER_UNAVAILABLE",
    AI_INVALID_RESPONSE: "AI_INVALID_RESPONSE",
    AI_JSON_PARSE_ERROR: "AI_JSON_PARSE_ERROR",
    AI_SAFETY_BLOCKED: "AI_SAFETY_BLOCKED",
    AI_INPUT_TOO_LARGE: "AI_INPUT_TOO_LARGE",
    AI_UNSUPPORTED_PROVIDER: "AI_UNSUPPORTED_PROVIDER"
});

const sanitizeErrorMessage = (message, secrets = []) => {
    let safe = typeof message === "string" ? message : "Lỗi xử lý AI.";
    for (const secret of secrets) {
        if (typeof secret === "string" && secret.trim().length >= 6) {
            safe = safe.split(secret).join("[REDACTED]");
        }
    }
    safe = safe.replace(/AIza[0-9A-Za-z\-_]{10,}/g, "[REDACTED]");
    safe = safe.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]");
    return safe;
};

const createAiError = (appCode, statusCode, message, { retryable = false, secrets = [] } = {}) => {
    const error = new Error(sanitizeErrorMessage(message, secrets));
    error.statusCode = statusCode;
    error.isOperational = true;
    error.appCode = appCode;
    error.retryable = Boolean(retryable);
    return error;
};

module.exports = {
    AI_ERROR_CODES,
    createAiError,
    sanitizeErrorMessage
};
