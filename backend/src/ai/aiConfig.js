const parseBoundedInt = (rawValue, fallback, min, max) => {
    if (rawValue === undefined || rawValue === null || rawValue === "") {
        return fallback;
    }
    const parsed = Number(rawValue);
    if (!Number.isInteger(parsed)) {
        return fallback;
    }
    return Math.min(max, Math.max(min, parsed));
};

const getAiConfig = (overrides = {}) => {
    const provider = String(overrides.provider || process.env.AI_PROVIDER || "gemini")
        .trim()
        .toLowerCase();

    const geminiApiKey =
        overrides.geminiApiKey !== undefined
            ? String(overrides.geminiApiKey || "").trim()
            : String(process.env.GEMINI_API_KEY || "").trim();

    const geminiModel = String(
        overrides.geminiModel || process.env.GEMINI_MODEL || "gemini-2.5-flash"
    ).trim();

    return {
        provider,
        timeoutMs: parseBoundedInt(
            overrides.timeoutMs ?? process.env.AI_REQUEST_TIMEOUT_MS,
            25000,
            1000,
            120000
        ),
        maxInputChars: parseBoundedInt(
            overrides.maxInputChars ?? process.env.AI_MAX_INPUT_CHARS,
            16000,
            500,
            100000
        ),
        maxOutputTokens: parseBoundedInt(
            overrides.maxOutputTokens ?? process.env.AI_MAX_OUTPUT_TOKENS,
            8192,
            128,
            16384
        ),
        maxRetries: parseBoundedInt(
            overrides.maxRetries ?? process.env.AI_MAX_RETRIES,
            1,
            0,
            2
        ),
        rateLimit: {
            windowMs: parseBoundedInt(
                overrides.rateLimitWindowMs ?? process.env.AI_RATE_LIMIT_WINDOW_MS,
                60000,
                1000,
                3600000
            ),
            maxRequests: parseBoundedInt(
                overrides.rateLimitMaxRequests ?? process.env.AI_RATE_LIMIT_MAX_REQUESTS,
                10,
                1,
                200
            )
        },
        gemini: {
            apiKey: geminiApiKey,
            model: geminiModel
        }
    };
};

const getSafeAiConfigSummary = (overrides = {}) => {
    const cfg = getAiConfig(overrides);
    return {
        provider: cfg.provider,
        model: cfg.gemini.model,
        hasApiKey: Boolean(cfg.gemini.apiKey),
        timeoutMs: cfg.timeoutMs,
        maxInputChars: cfg.maxInputChars,
        maxOutputTokens: cfg.maxOutputTokens,
        maxRetries: cfg.maxRetries,
        rateLimit: cfg.rateLimit
    };
};

module.exports = {
    getAiConfig,
    getSafeAiConfigSummary
};
