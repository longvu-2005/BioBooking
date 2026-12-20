const MAX_ASSET_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_IMAGE_MIME_TYPES = Object.freeze(["image/jpeg", "image/png", "image/webp"]);

const MIME_ALIASES = Object.freeze({
    "image/jpg": "image/jpeg",
    "image/pjpeg": "image/jpeg",
    "image/jpeg": "image/jpeg",
    "image/png": "image/png",
    "image/webp": "image/webp"
});

const MIME_TO_EXT = Object.freeze({
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp"
});

function createValidationError(statusCode, message, field = "file") {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    error.field = field;
    return error;
}

/**
 * Detect image MIME type from magic bytes only.
 * Explicitly rejects SVG/XML/HTML and non-supported binary formats.
 *
 * @param {Buffer} buffer
 * @returns {string|null}
 */
function detectImageMimeFromMagicBytes(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
        return null;
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return "image/jpeg";
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer.length >= 8 &&
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return "image/png";
    }

    // WebP: "RIFF" .... "WEBP"
    if (
        buffer.length >= 12 &&
        buffer[0] === 0x52 &&
        buffer[1] === 0x49 &&
        buffer[2] === 0x46 &&
        buffer[3] === 0x46 &&
        buffer[8] === 0x57 &&
        buffer[9] === 0x45 &&
        buffer[10] === 0x42 &&
        buffer[11] === 0x50
    ) {
        return "image/webp";
    }

    return null;
}

function isLikelySvgOrMarkup(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) return false;
    const head = buffer.subarray(0, 256).toString("utf8").trimStart().toLowerCase();
    return head.startsWith("<svg") || head.startsWith("<?xml") || head.startsWith("<!doctype") || head.includes("<svg");
}

function sanitizeDisplayFileName(originalName) {
    if (typeof originalName !== "string") return "image";
    const base = originalName
        .replace(/^.*[\\/]/, "")
        .replace(/[\0\r\n]/g, "")
        .trim();
    if (!base) return "image";
    return base.slice(0, 255);
}

/**
 * Validate uploaded image buffer + declared MIME type against Group 5 rules.
 *
 * @param {{ buffer: Buffer, declaredMimeType?: string, originalName?: string }} file
 * @returns {{ mimeType: string, extension: string, size: number, displayFileName: string }}
 */
function validateUploadedImageFile(file) {
    if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
        throw createValidationError(400, "Tệp tải lên không được để trống.");
    }

    if (file.buffer.length > MAX_ASSET_BYTES) {
        throw createValidationError(413, "Kích thước ảnh vượt quá giới hạn 2 MB.");
    }

    const rawDeclared =
        typeof file.declaredMimeType === "string" ? file.declaredMimeType.trim().toLowerCase() : "";

    if (rawDeclared && rawDeclared.includes("svg")) {
        throw createValidationError(400, "Không hỗ trợ định dạng SVG. Chỉ chấp nhận JPEG, PNG hoặc WebP.");
    }

    if (isLikelySvgOrMarkup(file.buffer)) {
        throw createValidationError(400, "Không hỗ trợ tệp SVG hoặc XML/HTML. Chỉ chấp nhận JPEG, PNG hoặc WebP.");
    }

    const detectedMime = detectImageMimeFromMagicBytes(file.buffer);
    if (!detectedMime || !ALLOWED_IMAGE_MIME_TYPES.includes(detectedMime)) {
        throw createValidationError(400, "Nội dung tệp không phải ảnh JPEG, PNG hoặc WebP hợp lệ.");
    }

    if (rawDeclared && rawDeclared !== "application/octet-stream") {
        const normalizedDeclared = MIME_ALIASES[rawDeclared];
        if (!normalizedDeclared || normalizedDeclared !== detectedMime) {
            throw createValidationError(400, "MIME type khai báo không khớp với nội dung ảnh thực tế.");
        }
    }

    return {
        mimeType: detectedMime,
        extension: MIME_TO_EXT[detectedMime],
        size: file.buffer.length,
        displayFileName: sanitizeDisplayFileName(file.originalName)
    };
}

module.exports = {
    MAX_ASSET_BYTES,
    ALLOWED_IMAGE_MIME_TYPES,
    detectImageMimeFromMagicBytes,
    validateUploadedImageFile,
    sanitizeDisplayFileName
};
