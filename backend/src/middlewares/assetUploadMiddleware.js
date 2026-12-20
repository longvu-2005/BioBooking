const { MAX_ASSET_BYTES } = require("../website/assets/assetValidation");

function createUploadMiddlewareError(statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    return error;
}

function parseContentTypeBoundary(contentType) {
    if (typeof contentType !== "string") return null;
    if (!contentType.toLowerCase().includes("multipart/form-data")) return null;
    const match = contentType.match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
    return match ? (match[1] || match[2]) : null;
}

function parseSingleMultipartFile(rawBuffer, boundary) {
    const boundaryMarker = Buffer.from(`--${boundary}`);
    const firstIdx = rawBuffer.indexOf(boundaryMarker);
    if (firstIdx === -1) {
        throw createUploadMiddlewareError(400, "Dữ liệu multipart/form-data không hợp lệ.");
    }

    let cursor = firstIdx + boundaryMarker.length;

    while (cursor < rawBuffer.length) {
        // "--" immediately after boundary signals end of multipart payload
        if (rawBuffer[cursor] === 0x2d && rawBuffer[cursor + 1] === 0x2d) {
            break;
        }

        // Skip CRLF after boundary
        if (rawBuffer[cursor] === 0x0d && rawBuffer[cursor + 1] === 0x0a) {
            cursor += 2;
        } else if (rawBuffer[cursor] === 0x0a) {
            cursor += 1;
        }

        const headerEnd = rawBuffer.indexOf(Buffer.from("\r\n\r\n"), cursor);
        if (headerEnd === -1) {
            throw createUploadMiddlewareError(400, "Header của phần tải lên không hợp lệ.");
        }

        const headerStr = rawBuffer.subarray(cursor, headerEnd).toString("utf8");
        const bodyStart = headerEnd + 4;
        const nextBoundary = rawBuffer.indexOf(boundaryMarker, bodyStart);
        if (nextBoundary === -1) {
            throw createUploadMiddlewareError(400, "Cấu trúc multipart/form-data chưa hoàn chỉnh.");
        }

        // Trim preceding CRLF before next boundary
        let bodyEnd = nextBoundary;
        if (bodyEnd >= 2 && rawBuffer[bodyEnd - 2] === 0x0d && rawBuffer[bodyEnd - 1] === 0x0a) {
            bodyEnd -= 2;
        } else if (bodyEnd >= 1 && rawBuffer[bodyEnd - 1] === 0x0a) {
            bodyEnd -= 1;
        }

        const dispositionLine = headerStr
            .split(/\r?\n/)
            .find((line) => line.toLowerCase().startsWith("content-disposition:"));

        if (dispositionLine && /filename=/i.test(dispositionLine)) {
            const filenameMatch = dispositionLine.match(/filename="([^"]*)"/i);
            const contentTypeLine = headerStr
                .split(/\r?\n/)
                .find((line) => line.toLowerCase().startsWith("content-type:"));
            const declaredMimeType = contentTypeLine
                ? contentTypeLine.split(":").slice(1).join(":").trim()
                : "";

            return {
                buffer: rawBuffer.subarray(bodyStart, bodyEnd),
                originalName: filenameMatch ? filenameMatch[1] : "image",
                declaredMimeType
            };
        }

        cursor = nextBoundary + boundaryMarker.length;
    }

    return null;
}

/**
 * Lightweight zero-dependency single-file multipart upload middleware.
 * Enforces hard ceiling slightly above MAX_ASSET_BYTES to capture multipart framing
 * while immediately rejecting oversized requests with HTTP 413.
 */
function singleAssetUploadMiddleware(req, _res, next) {
    const boundary = parseContentTypeBoundary(req.headers["content-type"]);
    if (!boundary) {
        return next(createUploadMiddlewareError(400, "Yêu cầu phải sử dụng multipart/form-data."));
    }

    // Allow up to 2 MB + 64 KB multipart header overhead before aborting stream
    const hardLimit = MAX_ASSET_BYTES + 64 * 1024;
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on("data", (chunk) => {
        if (settled) return;
        totalBytes += chunk.length;
        if (totalBytes > hardLimit) {
            settled = true;
            req.pause();
            next(createUploadMiddlewareError(413, "Kích thước tệp vượt quá giới hạn 2 MB."));
            return;
        }
        chunks.push(chunk);
    });

    req.on("error", () => {
        if (settled) return;
        settled = true;
        next(createUploadMiddlewareError(400, "Lỗi đọc dữ liệu tải lên."));
    });

    req.on("end", () => {
        if (settled) return;
        settled = true;
        try {
            const rawBuffer = Buffer.concat(chunks, totalBytes);
            const parsedFile = parseSingleMultipartFile(rawBuffer, boundary);
            if (!parsedFile) {
                return next(createUploadMiddlewareError(400, "Không tìm thấy tệp ảnh trong yêu cầu tải lên."));
            }
            req.uploadedAssetFile = parsedFile;
            return next();
        } catch (err) {
            return next(err);
        }
    });
}

module.exports = {
    singleAssetUploadMiddleware,
    parseSingleMultipartFile
};
