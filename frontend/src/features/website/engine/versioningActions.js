import { serializeDocumentForSaveCheck } from "./saveStateUtils";

/**
 * Derive published status summary for BuilderToolbar.
 * Never treats a saved Draft as Published.
 */
export function derivePublishedStatus({ page, isDirty = false, lastPublishedDraftVersion = null }) {
    if (!page) {
        return { kind: "unpublished", label: "Chưa xuất bản" };
    }
    if (!page.isPublished) {
        return { kind: "unpublished", label: "Chưa xuất bản" };
    }
    const hasDraftAhead =
        isDirty ||
        (lastPublishedDraftVersion !== null &&
            Number(page.draftVersion) > Number(lastPublishedDraftVersion));

    if (hasDraftAhead) {
        return {
            kind: "published_with_pending_draft",
            label: `Published v${page.publishedVersion} · Có thay đổi chưa xuất bản`
        };
    }
    return {
        kind: "published",
        label: `Published v${page.publishedVersion}`
    };
}

/**
 * Execute Save Draft action cleanly without losing History or local Document on error.
 */
export async function executeSaveDraftAction({
    page,
    draftJson,
    isSaving,
    savePageDraftFn,
    formatErrorFn
}) {
    if (!page || !draftJson || isSaving) {
        return { skipped: true };
    }

    try {
        const res = await savePageDraftFn(page.id, {
            expectedDraftVersion: page.draftVersion,
            draftJson
        });
        const updated = res?.data?.page || null;
        return {
            ok: true,
            updatedPage: updated,
            savedSnapshotJson: serializeDocumentForSaveCheck(draftJson),
            nextDraftVersion: updated?.draftVersion ?? page.draftVersion + 1
        };
    } catch (err) {
        const status = err?.response?.status;
        const code = err?.response?.data?.code;
        if (status === 409 || code === "DRAFT_VERSION_CONFLICT") {
            return {
                ok: false,
                errorKind: "conflict",
                message: formatErrorFn(err)
            };
        }
        return {
            ok: false,
            errorKind: "error",
            message: formatErrorFn(
                err,
                status === 413 ? "Nội dung trang vượt quá giới hạn 512KB (413)." : "Không thể lưu bản nháp."
            )
        };
    }
}

/**
 * Execute Publish action: blocks dirty Drafts and duplicate requests,
 * never auto-retries 409, and returns updated Published metadata.
 */
export async function executePublishAction({
    page,
    isDirty,
    isSaving,
    isPublishing,
    note,
    publishPageFn,
    formatErrorFn
}) {
    if (!page || isSaving || isPublishing) {
        return { skipped: true };
    }
    if (isDirty) {
        return {
            ok: false,
            errorKind: "dirty_blocked",
            message: "Vui lòng Lưu bản nháp trước khi Xuất bản để đảm bảo xuất bản đúng nội dung mới nhất."
        };
    }

    try {
        const payload = {
            expectedDraftVersion: page.draftVersion
        };
        if (typeof note === "string" && note.trim()) {
            payload.note = note.trim();
        }
        const res = await publishPageFn(page.id, payload);
        const data = res?.data || null;
        return {
            ok: true,
            publishedData: data
        };
    } catch (err) {
        const status = err?.response?.status;
        const code = err?.response?.data?.code;
        return {
            ok: false,
            errorKind: status === 409 || code === "DRAFT_VERSION_CONFLICT" ? "conflict" : "error",
            message: formatErrorFn(err, "Không thể xuất bản trang website.")
        };
    }
}

/**
 * Execute Restore Version action: blocks duplicate requests, fetches restored Draft,
 * and signals caller to sync DraftJson, DraftVersion, savedSnapshotJson, and reset History.
 */
export async function executeRestoreVersionAction({
    page,
    versionId,
    isRestoring,
    restorePageVersionFn,
    getPageByIdFn,
    formatErrorFn
}) {
    if (!page || !versionId || isRestoring) {
        return { skipped: true };
    }

    try {
        const res = await restorePageVersionFn(page.id, versionId, {
            expectedDraftVersion: page.draftVersion
        });
        const restoreData = res?.data || null;
        const refreshed = await getPageByIdFn(page.id);
        const reloadedPage = refreshed?.data?.page || null;

        return {
            ok: true,
            restoreData,
            reloadedPage
        };
    } catch (err) {
        const status = err?.response?.status;
        const code = err?.response?.data?.code;
        const errorKind =
            code === "INVALID_ASSET_REFERENCE"
                ? "invalid_asset"
                : status === 409 || code === "DRAFT_VERSION_CONFLICT"
                ? "conflict"
                : "error";

        return {
            ok: false,
            errorKind,
            message: formatErrorFn(err, "Không thể khôi phục phiên bản.")
        };
    }
}

export async function executeUnpublishAction({
    page,
    isSaving,
    isPublishing,
    isUnpublishing,
    unpublishPageFn,
    formatErrorFn
}) {
    if (!page || !page.isPublished || isSaving || isPublishing || isUnpublishing) {
        return { skipped: true };
    }

    try {
        const res = await unpublishPageFn(page.id, {
            expectedPublishedVersion: page.publishedVersion
        });
        return {
            ok: true,
            unpublishData: res?.data || null
        };
    } catch (err) {
        const status = err?.response?.status;
        const code = err?.response?.data?.code;
        return {
            ok: false,
            errorKind: status === 409 || code === "PUBLISHED_VERSION_CONFLICT" ? "conflict" : "error",
            message: formatErrorFn(err, "Không thể hủy xuất bản trang.")
        };
    }
}
