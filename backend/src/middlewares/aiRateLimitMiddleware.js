const { getAiConfig } = require("../ai/aiConfig");

const aiRateLimitHits = new Map();

const createAiRateLimitMiddleware = (overrides = {}) => {
    return (req, res, next) => {
        if (process.env.DISABLE_AI_RATE_LIMIT === "true" && !overrides.forceEnable) {
            return next();
        }

        const cfg = getAiConfig(overrides);
        const windowMs = cfg.rateLimit.windowMs;
        const maxRequests = cfg.rateLimit.maxRequests;

        const key = String(req.user?.id || req.ip || "anonymous");
        const now = Date.now();
        const record = aiRateLimitHits.get(key);

        if (!record || now - record.windowStart >= windowMs) {
            aiRateLimitHits.set(key, { windowStart: now, count: 1 });
            return next();
        }

        if (record.count >= maxRequests) {
            const retryAfterSeconds = Math.max(
                1,
                Math.ceil((record.windowStart + windowMs - now) / 1000)
            );
            res.set("Retry-After", String(retryAfterSeconds));
            return res.status(429).json({
                success: false,
                code: "AI_RATE_LIMITED",
                message: `Bạn đã gửi quá nhiều yêu cầu AI. Vui lòng thử lại sau ${retryAfterSeconds} giây.`
            });
        }

        record.count += 1;
        return next();
    };
};

const resetAiRateLimitStore = () => {
    aiRateLimitHits.clear();
};

module.exports = {
    createAiRateLimitMiddleware,
    resetAiRateLimitStore
};
