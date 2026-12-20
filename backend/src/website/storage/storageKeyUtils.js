const path = require("path");
const { createStorageError } = require("./storageErrors");

const SAFE_KEY_REGEX = /^[a-zA-Z0-9._/-]+$/;
const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Validate and normalize a system-managed storageKey.
 * Rejects traversal, backslashes, encoded sequences, null bytes, and empty segments.
 *
 * @param {string} storageKey
 * @returns {string}
 */
function normalizeAndValidateStorageKey(storageKey) {
    if (typeof storageKey !== "string") {
        throw createStorageError("STORAGE_INVALID_KEY", 400, "Invalid storage key.");
    }

    const trimmed = storageKey.trim();
    if (!trimmed || trimmed.length > 512) {
        throw createStorageError("STORAGE_INVALID_KEY", 400, "Invalid storage key.");
    }

    if (
        trimmed.includes("\0") ||
        trimmed.includes("\\") ||
        trimmed.includes("%") ||
        trimmed.includes(":") ||
        trimmed.startsWith("/") ||
        trimmed.endsWith("/") ||
        !SAFE_KEY_REGEX.test(trimmed)
    ) {
        throw createStorageError("STORAGE_INVALID_KEY", 400, "Invalid storage key.");
    }

    const segments = trimmed.split("/");
    for (const seg of segments) {
        if (!seg || seg === "." || seg === ".." || seg.includes("..") || !SAFE_SEGMENT_REGEX.test(seg)) {
            throw createStorageError("STORAGE_INVALID_KEY", 400, "Invalid storage key.");
        }
    }

    return segments.join("/");
}

/**
 * Resolve a validated storageKey strictly within rootDir.
 *
 * @param {string} rootDir
 * @param {string} storageKey
 * @returns {{ normalizedKey: string, rootResolved: string, targetPath: string }}
 */
function resolvePathWithinRoot(rootDir, storageKey) {
    if (typeof rootDir !== "string" || !rootDir.trim()) {
        throw createStorageError("STORAGE_CONFIG_ERROR", 500, "Storage root directory is not configured.");
    }

    const normalizedKey = normalizeAndValidateStorageKey(storageKey);
    const rootResolved = path.resolve(rootDir);
    const targetPath = path.resolve(rootResolved, ...normalizedKey.split("/"));
    const relative = path.relative(rootResolved, targetPath);

    if (!relative || relative === "." || relative.startsWith("..") || path.isAbsolute(relative)) {
        throw createStorageError("STORAGE_INVALID_KEY", 400, "Storage key escapes storage root.");
    }

    return {
        normalizedKey,
        rootResolved,
        targetPath
    };
}

module.exports = {
    normalizeAndValidateStorageKey,
    resolvePathWithinRoot
};
