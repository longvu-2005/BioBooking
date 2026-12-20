/**
 * Serialize a Website Document deterministically for dirty comparison.
 *
 * @param {object|null} document
 * @returns {string}
 */
export function serializeDocumentForSaveCheck(document) {
    if (!document || typeof document !== "object") return "";
    try {
        return JSON.stringify(document);
    } catch {
        return "";
    }
}

/**
 * Derive the current Builder save state without ever reporting "saved"
 * when an error, conflict, or unsaved edit is active.
 *
 * @param {object} params
 * @param {boolean} params.isSaving
 * @param {"error"|"conflict"|null} params.saveErrorState
 * @param {boolean} params.isDirty
 * @returns {"saved"|"dirty"|"saving"|"error"|"conflict"}
 */
export function deriveSaveState({ isSaving, saveErrorState, isDirty }) {
    if (isSaving) return "saving";
    if (saveErrorState === "conflict") return "conflict";
    if (saveErrorState === "error") return "error";
    if (isDirty) return "dirty";
    return "saved";
}
