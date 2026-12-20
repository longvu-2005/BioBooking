const { assertValidStorageAdapter } = require("./StorageAdapter");
const { LocalStorageAdapter } = require("./LocalStorageAdapter");
const { createStorageError } = require("./storageErrors");

let cachedAdapter = null;

function createStorageAdapter(options = {}) {
    const nodeEnv = String(options.nodeEnv ?? process.env.NODE_ENV ?? "development")
        .trim()
        .toLowerCase();

    const rawProvider =
        options.provider !== undefined ? options.provider : process.env.STORAGE_PROVIDER;

    const hasExplicitProvider = typeof rawProvider === "string" && rawProvider.trim().length > 0;
    const provider = hasExplicitProvider
        ? rawProvider.trim().toLowerCase()
        : nodeEnv === "production"
        ? ""
        : "local";

    if (!provider) {
        throw createStorageError(
            "STORAGE_CONFIG_ERROR",
            500,
            "STORAGE_PROVIDER must be explicitly configured in production."
        );
    }

    if (provider === "local") {
        const adapter = new LocalStorageAdapter(options.localOptions || {});
        return assertValidStorageAdapter(adapter);
    }

    throw createStorageError(
        "STORAGE_CONFIG_ERROR",
        500,
        `Unsupported storage provider: ${provider}.`
    );
}

function getStorageAdapter() {
    if (!cachedAdapter) {
        cachedAdapter = createStorageAdapter();
    }
    return cachedAdapter;
}

function resetStorageAdapter() {
    cachedAdapter = null;
}

module.exports = {
    createStorageAdapter,
    getStorageAdapter,
    resetStorageAdapter
};
