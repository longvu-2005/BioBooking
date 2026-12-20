const { StorageAdapter, REQUIRED_METHODS, assertValidStorageAdapter } = require("./StorageAdapter");
const { LocalStorageAdapter } = require("./LocalStorageAdapter");
const { createStorageAdapter, getStorageAdapter, resetStorageAdapter } = require("./storageFactory");
const { normalizeAndValidateStorageKey, resolvePathWithinRoot } = require("./storageKeyUtils");
const { createStorageError } = require("./storageErrors");

module.exports = {
    StorageAdapter,
    REQUIRED_METHODS,
    assertValidStorageAdapter,
    LocalStorageAdapter,
    createStorageAdapter,
    getStorageAdapter,
    resetStorageAdapter,
    normalizeAndValidateStorageKey,
    resolvePathWithinRoot,
    createStorageError
};
