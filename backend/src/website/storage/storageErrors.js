/**
 * Operational error helper for Website Storage layer.
 * Uses `storageCode` instead of `code` so Express errorHandler treats it as a
 * controlled operational error and never leaks driver/filesystem internals.
 */
function createStorageError(storageCode, statusCode, message) {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    error.storageCode = storageCode;
    return error;
}

module.exports = {
    createStorageError
};
