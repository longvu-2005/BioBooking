const AIProvider = require("./AIProvider");
const { getAiConfig } = require("./aiConfig");
const { AI_ERROR_CODES, createAiError } = require("./aiErrors");

const SAFETY_FINISH_REASONS = new Set([
    "SAFETY",
    "RECITATION",
    "PROHIBITED_CONTENT",
    "BLOCKLIST",
    "SPII"
]);

const defaultClientFactory = ({ apiKey }) => {
    const { GoogleGenAI } = require("@google/genai");
    return new GoogleGenAI({ apiKey });
};

const extractTextFromResponse = (response) => {
    if (!response || typeof response !== "object") return "";

    if (typeof response.text === "string") {
        return response.text;
    }

    const candidates = Array.isArray(response.candidates) ? response.candidates : [];
    for (const candidate of candidates) {
        const parts = candidate?.content?.parts;
        if (Array.isArray(parts)) {
            const joined = parts
                .map((p) => (typeof p?.text === "string" ? p.text : ""))
                .filter(Boolean)
                .join("");
            if (joined) return joined;
        }
    }

    return "";
};

const stripMarkdownJsonFence = (raw) => {
    const trimmed = String(raw || "").trim();
    const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
    return fenceMatch ? fenceMatch[1].trim() : trimmed;
};

const computeInputCharLength = ({ systemInstruction = "", prompt = "", messages = [] }) => {
    let total = String(systemInstruction || "").length + String(prompt || "").length;
    if (Array.isArray(messages)) {
        for (const msg of messages) {
            total += String(msg?.content || msg?.text || "").length;
        }
    }
    return total;
};

const buildContents = ({ prompt, messages }) => {
    if (Array.isArray(messages) && messages.length > 0) {
        return messages.map((m) => ({
            role: m.role === "assistant" || m.role === "model" ? "model" : "user",
            parts: [{ text: String(m.content || m.text || "") }]
        }));
    }
    return String(prompt || "");
};

class GeminiProvider extends AIProvider {
    constructor(options = {}) {
        super();
        this.config = getAiConfig(options.configOverrides || options);
        this.clientFactory =
            typeof options.clientFactory === "function"
                ? options.clientFactory
                : defaultClientFactory;
        this._client = null;
    }

    get name() {
        return "gemini";
    }

    _getClient() {
        const apiKey = this.config.gemini.apiKey;
        if (!apiKey) {
            throw createAiError(
                AI_ERROR_CODES.AI_PROVIDER_NOT_CONFIGURED,
                503,
                "Dịch vụ AI chưa được cấu hình API Key trên máy chủ."
            );
        }
        if (!this._client) {
            this._client = this.clientFactory({ apiKey });
        }
        return this._client;
    }

    _mapProviderError(err) {
        if (err && err.isOperational && err.appCode) {
            return err;
        }

        const secrets = [this.config.gemini.apiKey];
        const status = Number(err?.status ?? err?.statusCode ?? err?.response?.status);
        const rawMsg = String(err?.message || "");
        const lowerMsg = rawMsg.toLowerCase();
        const errCode = String(err?.code || "").toUpperCase();

        if (err?.name === "AbortError" || errCode === "ETIMEDOUT" || lowerMsg.includes("timeout")) {
            return createAiError(
                AI_ERROR_CODES.AI_TIMEOUT,
                504,
                "Yêu cầu tới dịch vụ AI quá thời gian chờ. Vui lòng thử lại.",
                { retryable: true, secrets }
            );
        }

        if (
            status === 401 ||
            status === 403 ||
            lowerMsg.includes("api key not valid") ||
            lowerMsg.includes("invalid api key")
        ) {
            return createAiError(
                AI_ERROR_CODES.AI_INVALID_API_KEY,
                503,
                "Cấu hình khóa dịch vụ AI không hợp lệ.",
                { retryable: false, secrets }
            );
        }

        if (status === 429 || lowerMsg.includes("quota") || lowerMsg.includes("resource_exhausted")) {
            const isQuota = lowerMsg.includes("quota");
            return createAiError(
                isQuota ? AI_ERROR_CODES.AI_QUOTA_EXCEEDED : AI_ERROR_CODES.AI_RATE_LIMITED,
                429,
                "Dịch vụ AI đang quá tải hoặc vượt hạn mức. Vui lòng thử lại sau.",
                { retryable: false, secrets }
            );
        }

        if (
            errCode === "ENOTFOUND" ||
            errCode === "ECONNREFUSED" ||
            errCode === "ECONNRESET" ||
            lowerMsg.includes("network") ||
            lowerMsg.includes("fetch failed")
        ) {
            return createAiError(
                AI_ERROR_CODES.AI_NETWORK_ERROR,
                503,
                "Không thể kết nối tới dịch vụ AI.",
                { retryable: true, secrets }
            );
        }

        if (status >= 500 || lowerMsg.includes("unavailable") || lowerMsg.includes("overloaded")) {
            return createAiError(
                AI_ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
                503,
                "Dịch vụ AI tạm thời không khả dụng. Vui lòng thử lại sau.",
                { retryable: true, secrets }
            );
        }

        return createAiError(
            AI_ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
            503,
            "Không thể xử lý yêu cầu AI ở thời điểm hiện tại.",
            { retryable: false, secrets }
        );
    }

    async _executeOnce({ systemInstruction, prompt, messages, jsonMode, responseSchema, maxOutputTokens, timeoutMs }) {
        const client = this._getClient();
        const effectiveTimeout = Math.min(
            this.config.timeoutMs,
            Number(timeoutMs) > 0 ? Number(timeoutMs) : this.config.timeoutMs
        );
        const effectiveMaxTokens = Math.min(
            this.config.maxOutputTokens,
            Number(maxOutputTokens) > 0 ? Number(maxOutputTokens) : this.config.maxOutputTokens
        );

        const controller = new AbortController();
        let timerId;

        const config = {
            maxOutputTokens: effectiveMaxTokens,
            abortSignal: controller.signal
        };

        if (systemInstruction) {
            config.systemInstruction = String(systemInstruction);
        }

        if (jsonMode) {
            config.responseMimeType = "application/json";
            if (responseSchema) {
                config.responseSchema = responseSchema;
            }
        }

        const apiCall = client.models.generateContent({
            model: this.config.gemini.model,
            contents: buildContents({ prompt, messages }),
            config
        });

        const timeoutPromise = new Promise((_, reject) => {
            timerId = setTimeout(() => {
                controller.abort();
                reject(
                    createAiError(
                        AI_ERROR_CODES.AI_TIMEOUT,
                        504,
                        "Yêu cầu tới dịch vụ AI quá thời gian chờ. Vui lòng thử lại.",
                        { retryable: true }
                    )
                );
            }, effectiveTimeout);
        });

        let response;
        try {
            response = await Promise.race([apiCall, timeoutPromise]);
        } catch (err) {
            throw this._mapProviderError(err);
        } finally {
            clearTimeout(timerId);
        }

        const blockReason = response?.promptFeedback?.blockReason;
        const finishReason = response?.candidates?.[0]?.finishReason;
        if (blockReason || (finishReason && SAFETY_FINISH_REASONS.has(String(finishReason).toUpperCase()))) {
            throw createAiError(
                AI_ERROR_CODES.AI_SAFETY_BLOCKED,
                422,
                "Yêu cầu hoặc phản hồi bị bộ lọc an toàn của AI từ chối."
            );
        }

        const text = extractTextFromResponse(response);
        if (!text || !text.trim()) {
            throw createAiError(
                AI_ERROR_CODES.AI_INVALID_RESPONSE,
                422,
                "Dịch vụ AI trả về phản hồi rỗng."
            );
        }

        return {
            provider: this.name,
            model: this.config.gemini.model,
            text: text.trim(),
            usage: response?.usageMetadata || null,
            finishReason: finishReason || null
        };
    }

    async _generateWithRetry(params) {
        const inputLength = computeInputCharLength(params);
        if (inputLength > this.config.maxInputChars) {
            throw createAiError(
                AI_ERROR_CODES.AI_INPUT_TOO_LARGE,
                400,
                `Nội dung đầu vào vượt quá giới hạn ${this.config.maxInputChars} ký tự.`
            );
        }
        if (inputLength === 0) {
            throw createAiError(
                AI_ERROR_CODES.AI_INVALID_RESPONSE,
                400,
                "Nội dung yêu cầu AI không được để trống."
            );
        }

        const maxAttempts = 1 + this.config.maxRetries;
        let lastError = null;

        for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
            try {
                return await this._executeOnce(params);
            } catch (err) {
                lastError = err;
                if (!err.retryable || attempt >= maxAttempts) {
                    throw err;
                }
            }
        }

        throw lastError;
    }

    async generateText(request = {}) {
        const result = await this._generateWithRetry({ ...request, jsonMode: false });
        return { ...result, json: null };
    }

    async generateJson(request = {}) {
        const result = await this._generateWithRetry({ ...request, jsonMode: true });
        const cleaned = stripMarkdownJsonFence(result.text);
        try {
            const parsed = JSON.parse(cleaned);
            return { ...result, json: parsed };
        } catch {
            throw createAiError(
                AI_ERROR_CODES.AI_JSON_PARSE_ERROR,
                422,
                "Dịch vụ AI trả về dữ liệu JSON không hợp lệ."
            );
        }
    }
}

module.exports = GeminiProvider;
