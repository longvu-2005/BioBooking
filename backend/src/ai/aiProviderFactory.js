const { getAiConfig } = require("./aiConfig");
const { AI_ERROR_CODES, createAiError } = require("./aiErrors");
const GeminiProvider = require("./GeminiProvider");

const createAIProvider = (options = {}) => {
    const config = getAiConfig(options.configOverrides || options);
    const providerName = String(options.provider || config.provider || "gemini")
        .trim()
        .toLowerCase();

    if (options.customProviders && typeof options.customProviders[providerName] === "function") {
        return options.customProviders[providerName]({ config, options });
    }

    if (providerName === "gemini") {
        return new GeminiProvider({
            configOverrides: config,
            clientFactory: options.clientFactory
        });
    }

    throw createAiError(
        AI_ERROR_CODES.AI_UNSUPPORTED_PROVIDER,
        500,
        `AI Provider '${providerName}' chưa được hỗ trợ.`
    );
};

module.exports = {
    createAIProvider
};
