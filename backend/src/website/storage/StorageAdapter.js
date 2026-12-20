const { createStorageError } = require("./storageErrors");

const REQUIRED_METHODS = ["save", "get", "delete", "exists", "getPublicUrl"];

/**
 * Provider-agnostic StorageAdapter contract for Website Builder assets.
 * All concrete adapters (Local, S3/R2/Azure in the future) must implement these methods.
 */
class StorageAdapter {
    async save(_buffer, _options = {}) {
        throw createStorageError("STORAGE_NOT_IMPLEMENTED", 500, "StorageAdapter.save() must be implemented.");
    }

    async get(_storageKey) {
        throw createStorageError("STORAGE_NOT_IMPLEMENTED", 500, "StorageAdapter.get() must be implemented.");
    }

    async delete(_storageKey) {
        throw createStorageError("STORAGE_NOT_IMPLEMENTED", 500, "StorageAdapter.delete() must be implemented.");
    }

    async exists(_storageKey) {
        throw createStorageError("STORAGE_NOT_IMPLEMENTED", 500, "StorageAdapter.exists() must be implemented.");
    }

    getPublicUrl(_storageKey) {
        throw createStorageError("STORAGE_NOT_IMPLEMENTED", 500, "StorageAdapter.getPublicUrl() must be implemented.");
    }
}

function assertValidStorageAdapter(adapter) {
    if (!adapter || typeof adapter !== "object") {
        throw createStorageError("STORAGE_CONFIG_ERROR", 500, "Storage adapter instance is missing.");
    }

    for (const method of REQUIRED_METHODS) {
        if (typeof adapter[method] !== "function") {
            throw createStorageError(
                "STORAGE_CONFIG_ERROR",
                500,
                `Storage adapter is missing required method: ${method}.`
            );
        }
    }

    return adapter;
}

module.exports = {
    StorageAdapter,
    REQUIRED_METHODS,
    assertValidStorageAdapter
};
