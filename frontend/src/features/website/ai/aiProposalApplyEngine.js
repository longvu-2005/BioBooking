import { pushHistoryState } from "../engine/historyEngine";
import { serializeDocumentForSaveCheck } from "../engine/saveStateUtils";

const cloneJson = (obj) => JSON.parse(JSON.stringify(obj));

export const validateProposalForCurrentPage = ({ proposal, page }) => {
    if (!proposal || !proposal.document || typeof proposal.document !== "object") {
        return { ok: false, errorKind: "invalid", message: "Proposal không có Document hợp lệ." };
    }
    if (!page || !page.id) {
        return { ok: false, errorKind: "invalid", message: "Không xác định được trang Website hiện tại." };
    }
    if (proposal.applied) {
        return { ok: false, errorKind: "already_applied", message: "Proposal này đã được áp dụng." };
    }
    if (
        proposal.targetPageId &&
        String(proposal.targetPageId).toLowerCase() !== String(page.id).toLowerCase()
    ) {
        return {
            ok: false,
            errorKind: "invalid",
            message: "Proposal này thuộc trang khác, không thể áp dụng vào trang hiện tại."
        };
    }
    if (proposal.document.schemaVersion !== 1 || !Array.isArray(proposal.document.sections)) {
        return { ok: false, errorKind: "invalid", message: "Cấu trúc Document trong Proposal không hợp lệ." };
    }
    const proposalPageType = proposal.document.pageMeta?.pageType;
    if (proposalPageType && page.pageType && proposalPageType !== page.pageType) {
        return {
            ok: false,
            errorKind: "invalid",
            message: `Proposal dành cho loại trang '${proposalPageType}', không khớp trang hiện tại ('${page.pageType}').`
        };
    }
    if (
        proposal.baseDraftVersion !== undefined &&
        proposal.baseDraftVersion !== null &&
        Number(proposal.baseDraftVersion) !== Number(page.draftVersion)
    ) {
        return {
            ok: false,
            errorKind: "conflict",
            message: `Proposal được tạo từ Draft v${proposal.baseDraftVersion}, nhưng Draft hiện tại là v${page.draftVersion}. Vui lòng tải lại Draft hoặc tạo Proposal mới.`
        };
    }

    return { ok: true, document: cloneJson(proposal.document) };
};

export async function executeApplyProposalToCurrentPage({
    proposal,
    page,
    history,
    isApplying = false,
    isSaving = false,
    savePageDraftFn,
    formatErrorFn
}) {
    if (isApplying || isSaving) {
        return { skipped: true };
    }

    const check = validateProposalForCurrentPage({ proposal, page });
    if (!check.ok) {
        return {
            ok: false,
            errorKind: check.errorKind,
            message: check.message
        };
    }

    const nextDoc = check.document;

    try {
        const res = await savePageDraftFn(page.id, {
            expectedDraftVersion: page.draftVersion,
            draftJson: nextDoc
        });
        const updatedPage = res?.data?.page || null;
        const nextDraftVersion = updatedPage?.draftVersion ?? Number(page.draftVersion) + 1;
        const nextHistory = pushHistoryState(history, nextDoc);

        return {
            ok: true,
            nextHistory,
            appliedDocument: nextDoc,
            updatedPage,
            savedSnapshotJson: serializeDocumentForSaveCheck(nextDoc),
            nextDraftVersion
        };
    } catch (err) {
        const status = err?.response?.status;
        const code = err?.response?.data?.code;
        if (status === 409 || code === "DRAFT_VERSION_CONFLICT") {
            return {
                ok: false,
                errorKind: "conflict",
                message: formatErrorFn
                    ? formatErrorFn(err)
                    : err?.response?.data?.message || "Xung đột phiên bản Draft (409)."
            };
        }
        return {
            ok: false,
            errorKind: "error",
            message: formatErrorFn
                ? formatErrorFn(err, "Không thể áp dụng và lưu Draft.")
                : err?.response?.data?.message || "Không thể áp dụng và lưu Draft."
        };
    }
}

export async function executeCreateNewPageFromProposal({
    proposal,
    name,
    slug,
    isApplying = false,
    createPageFn,
    formatErrorFn
}) {
    if (isApplying) {
        return { skipped: true };
    }
    if (!proposal || !proposal.document || typeof proposal.document !== "object") {
        return { ok: false, errorKind: "invalid", message: "Proposal không có Document hợp lệ." };
    }
    if (proposal.applied) {
        return { ok: false, errorKind: "already_applied", message: "Proposal này đã được áp dụng." };
    }
    const trimmedName = String(name || "").trim();
    const trimmedSlug = String(slug || "").trim().toLowerCase();
    if (!trimmedName || !trimmedSlug) {
        return { ok: false, errorKind: "invalid", message: "Vui lòng nhập tên trang và slug hợp lệ." };
    }

    const pageType = proposal.document.pageMeta?.pageType || "landing";
    const nextDoc = cloneJson(proposal.document);

    try {
        const res = await createPageFn({
            pageType,
            name: trimmedName,
            slug: trimmedSlug,
            seoDescription: proposal.document.pageMeta?.description || "",
            draftJson: nextDoc
        });
        const createdPage = res?.data?.page || null;
        return {
            ok: true,
            createdPage
        };
    } catch (err) {
        return {
            ok: false,
            errorKind: err?.response?.status === 409 ? "conflict" : "error",
            message: formatErrorFn
                ? formatErrorFn(err, "Không thể tạo trang mới từ Proposal.")
                : err?.response?.data?.message || "Không thể tạo trang mới từ Proposal."
        };
    }
}
