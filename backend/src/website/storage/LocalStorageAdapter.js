const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { StorageAdapter } = require("./StorageAdapter");
const { createStorageError } = require("./storageErrors");
const { normalizeAndValidateStorageKey, resolvePathWithinRoot } = require("./storageKeyUtils");

const MIME_TO_EXT = Object.freeze({
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
});

const SAFE_EXT_REGEX = /^[a-z0-9]{1,10}$/;

function resolveDefaultLocalRoot() {
    return path.resolve(process.cwd(), "storage", "website-assets");
}

function resolveValidatedExtension(options = {}) {
    if (typeof options.mimeType === "string" && options.mimeType.trim()) {
        const mapped = MIME_TO_EXT[options.mimeType.trim().toLowerCase()];
        if (mapped) {
            return mapped;
        }
    }

    if (typeof options.extension === "string" && options.extension.trim()) {
        const cleaned = options.extension.trim().toLowerCase().replace(/^\./, "");
        if (SAFE_EXT_REGEX.test(cleaned)) {
            return cleaned;
        }
    }

    return "bin";
}

function sanitizePublicBaseUrl(rawUrl) {
    if (typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim().replace(/\/+$/, "");
    if (!trimmed) return null;

    if (trimmed.startsWith("/") || /^https?:\/\//i.test(trimmed)) {
        return trimmed;
    }

    throw createStorageError(
        "STORAGE_CONFIG_ERROR",
        500,
        "STORAGE_PUBLIC_BASE_URL must be a relative URL path or an http(s) URL."
    );
}

class LocalStorageAdapter extends StorageAdapter {
    constructor(options = {}) {
        super();
        const configuredRoot =
            typeof options.rootDir === "string" && options.rootDir.trim()
                ? options.rootDir.trim()
                : typeof process.env.STORAGE_LOCAL_ROOT === "string" && process.env.STORAGE_LOCAL_ROOT.trim()
                ? process.env.STORAGE_LOCAL_ROOT.trim()
                : resolveDefaultLocalRoot();

        this.rootDir = path.resolve(configuredRoot);
        this.createIfMissing = options.createIfMissing !== false;
        this.publicBaseUrl = sanitizePublicBaseUrl(
            options.publicBaseUrl !== undefined ? options.publicBaseUrl : process.env.STORAGE_PUBLIC_BASE_URL
        );
        this.uuidGenerator =
            typeof options.uuidGenerator === "function" ? options.uuidGenerator : () => crypto.randomUUID();
    }

    async _ensureRootReady() {
        try {
            const stat = await fs.promises.lstat(this.rootDir).catch((err) => {
                if (err.code === "ENOENT") return null;
                throw err;
            });

            if (!stat) {
                if (!this.createIfMissing) {
                    throw createStorageError("STORAGE_IO_ERROR", 500, "Storage directory does not exist.");
                }
                await fs.promises.mkdir(this.rootDir, { recursive: true });
                return;
            }

            if (!stat.isDirectory()) {
                throw createStorageError("STORAGE_IO_ERROR", 500, "Storage root path is not a directory.");
            }
        } catch (err) {
            if (err?.isOperational) throw err;
            throw createStorageError("STORAGE_IO_ERROR", 500, "Failed to initialize storage directory.");
        }
    }

    async _assertRealPathContained(targetPath) {
        try {
            const [rootReal, targetReal] = await Promise.all([
                fs.promises.realpath(this.rootDir),
                fs.promises.realpath(targetPath)
            ]);
            const rel = path.relative(rootReal, targetReal);
            if (!rel || rel === "." || rel.startsWith("..") || path.isAbsolute(rel)) {
                throw createStorageError("STORAGE_INVALID_KEY", 400, "Storage key escapes storage root.");
            }
        } catch (err) {
            if (err?.isOperational) throw err;
            if (err.code === "ENOENT") {
                throw createStorageError("STORAGE_NOT_FOUND", 404, "Stored file was not found.");
            }
            throw createStorageError("STORAGE_IO_ERROR", 500, "Failed to access file in storage.");
        }
    }

    async save(buffer, options = {}) {
        if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
            throw createStorageError("STORAGE_INVALID_INPUT", 400, "File buffer must be a non-empty Buffer.");
        }

        await this._ensureRootReady();

        const ext = resolveValidatedExtension(options);
        const fileId = String(this.uuidGenerator()).replace(/[^a-zA-Z0-9_-]/g, "");
        if (!fileId) {
            throw createStorageError("STORAGE_IO_ERROR", 500, "Failed to generate safe storage identifier.");
        }

        const fileName = `${fileId}.${ext}`;
        let rawKey = fileName;

        if (typeof options.prefix === "string" && options.prefix.trim()) {
            const cleanPrefix = normalizeAndValidateStorageKey(options.prefix.trim());
            rawKey = `${cleanPrefix}/${fileName}`;
        }

        const { normalizedKey, targetPath } = resolvePathWithinRoot(this.rootDir, rawKey);
        const parentDir = path.dirname(targetPath);

        try {
            await fs.promises.mkdir(parentDir, { recursive: true });
            await fs.promises.writeFile(targetPath, buffer, { flag: "wx" });
        } catch (err) {
            if (err.code === "EEXIST") {
                throw createStorageError("STORAGE_CONFLICT", 409, "Target storage key already exists.");
            }
            throw createStorageError("STORAGE_IO_ERROR", 500, "Failed to write file to storage.");
        }

        return {
            storageKey: normalizedKey,
            mimeType: typeof options.mimeType === "string" ? options.mimeType.trim().toLowerCase() : null,
            size: buffer.length,
            publicUrl: this.getPublicUrl(normalizedKey)
        };
    }

    async get(storageKey) {
        const { normalizedKey, targetPath } = resolvePathWithinRoot(this.rootDir, storageKey);
        await this._assertRealPathContained(targetPath);

        try {
            const stat = await fs.promises.lstat(targetPath);
            if (!stat.isFile()) {
                throw createStorageError("STORAGE_INVALID_KEY", 400, "Storage key must reference a file.");
            }
            const buffer = await fs.promises.readFile(targetPath);
            return {
                buffer,
                storageKey: normalizedKey,
                size: buffer.length
            };
        } catch (err) {
            if (err?.isOperational) throw err;
            if (err.code === "ENOENT") {
                throw createStorageError("STORAGE_NOT_FOUND", 404, "Stored file was not found.");
            }
            throw createStorageError("STORAGE_IO_ERROR", 500, "Failed to read file from storage.");
        }
    }

    async delete(storageKey) {
        const { normalizedKey, targetPath } = resolvePathWithinRoot(this.rootDir, storageKey);

        try {
            const stat = await fs.promises.lstat(targetPath);
            if (stat.isDirectory()) {
                throw createStorageError("STORAGE_INVALID_KEY", 400, "Cannot delete a directory via storageKey.");
            }
            await this._assertRealPathContained(targetPath);
            await fs.promises.unlink(targetPath);
            return {
                deleted: true,
                storageKey: normalizedKey
            };
        } catch (err) {
            if (err?.isOperational) throw err;
            if (err.code === "ENOENT") {
                return {
                    deleted: false,
                    storageKey: normalizedKey
                };
            }
            throw createStorageError("STORAGE_IO_ERROR", 500, "Failed to delete file from storage.");
        }
    }

    async exists(storageKey) {
        let resolved;
        try {
            resolved = resolvePathWithinRoot(this.rootDir, storageKey);
        } catch {
            return false;
        }

        try {
            const stat = await fs.promises.lstat(resolved.targetPath);
            if (!stat.isFile()) {
                return false;
            }
            await this._assertRealPathContained(resolved.targetPath);
            return true;
        } catch {
            return false;
        }
    }

    getPublicUrl(storageKey) {
        const normalizedKey = normalizeAndValidateStorageKey(storageKey);
        if (!this.publicBaseUrl) {
            return null;
        }
        return `${this.publicBaseUrl}/${normalizedKey}`;
    }
}

module.exports = {
    LocalStorageAdapter
};
