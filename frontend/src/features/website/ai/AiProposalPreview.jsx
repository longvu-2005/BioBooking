import { useState } from "react";
import { FiAlertCircle, FiAlertTriangle, FiCheck, FiEye, FiPlus, FiRefreshCw, FiTrash2 } from "react-icons/fi";
import WebsiteRenderer from "../renderer/WebsiteRenderer";
import { OP_LABELS } from "./aiAssistantUtils";

function AiProposalPreview({
    proposal,
    currentDraftVersion = 1,
    currentPageType = "bio",
    device = "desktop",
    liveData = null,
    isApplying = false,
    applyError = null,
    onApplyToCurrentPage,
    onCreateNewPage,
    onReloadDraft,
    onDiscard
}) {
    const [showRenderer, setShowRenderer] = useState(true);
    const [showNewPageForm, setShowNewPageForm] = useState(false);
    const [newPageName, setNewPageName] = useState(
        proposal?.document?.pageMeta?.title || "Trang AI mới"
    );
    const [newPageSlug, setNewPageSlug] = useState("ai-page-moi");

    if (!proposal || !proposal.document) return null;

    const operations = Array.isArray(proposal.operations) ? proposal.operations : [];
    const warnings = Array.isArray(proposal.warnings) ? proposal.warnings : [];
    const proposalPageType = proposal.document.pageMeta?.pageType || currentPageType;

    const isStaleVersion =
        proposal.baseDraftVersion !== undefined &&
        proposal.baseDraftVersion !== null &&
        Number(proposal.baseDraftVersion) !== Number(currentDraftVersion);

    const isPageTypeMismatch = Boolean(
        proposalPageType && currentPageType && proposalPageType !== currentPageType
    );

    const isApplied = Boolean(proposal.applied);
    const canApplyToCurrent = !isApplied && !isStaleVersion && !isPageTypeMismatch && !isApplying;

    return (
        <div className="wb-ai-proposal" role="region" aria-label="Xem trước AI Proposal">
            <div className="wb-ai-proposal__head">
                <div>
                    <span className={`wb-ai-proposal__badge ${isApplied ? "is-applied" : ""}`}>
                        {isApplying
                            ? "Đang áp dụng & lưu Draft..."
                            : isApplied
                            ? `Đã áp dụng vào Builder · Đã lưu Draft v${currentDraftVersion}`
                            : "AI Proposal · Chưa áp dụng vào Draft"}
                    </span>
                    <div className="wb-ai-proposal__meta">
                        Draft hiện tại: v{currentDraftVersion}
                        {proposal.baseDraftVersion ? ` · Proposal từ Draft v${proposal.baseDraftVersion}` : ""}
                    </div>
                </div>
                <button
                    type="button"
                    className="wb-tool-btn"
                    onClick={() => setShowRenderer((v) => !v)}
                >
                    <FiEye />
                    <span>{showRenderer ? "Ẩn Preview" : "Xem Preview"}</span>
                </button>
            </div>

            {proposal.summary && <p className="wb-ai-proposal__summary">{proposal.summary}</p>}

            {isStaleVersion && !isApplied && (
                <div className="wb-ai-proposal__warnings" role="alert">
                    <div className="wb-ai-proposal__warnings-title">
                        <FiAlertTriangle />
                        <span>
                            Proposal cũ hơn Draft hiện tại (v{proposal.baseDraftVersion} &lt; v{currentDraftVersion}).
                            Vui lòng tạo Proposal mới trên Draft hiện tại.
                        </span>
                    </div>
                </div>
            )}

            {isPageTypeMismatch && !isApplied && (
                <div className="wb-ai-proposal__warnings" role="alert">
                    <div className="wb-ai-proposal__warnings-title">
                        <FiAlertTriangle />
                        <span>
                            Proposal là loại trang &apos;{proposalPageType}&apos;, khác trang đang mở (&apos;{currentPageType}&apos;).
                            Bạn có thể tạo trang mới thay vì ghi đè trang hiện tại.
                        </span>
                    </div>
                </div>
            )}

            {operations.length > 0 && (
                <div className="wb-ai-proposal__ops">
                    <strong>Các thay đổi đề xuất ({operations.length}):</strong>
                    <ul>
                        {operations.map((op, idx) => (
                            <li key={`${op.op}_${idx}`}>
                                <span>{OP_LABELS[op.op] || op.op}</span>
                                {op.targetNodeId && <code>{op.targetNodeId}</code>}
                                {op.parentId && <code>→ {op.parentId}</code>}
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {warnings.length > 0 && (
                <div className="wb-ai-proposal__warnings" role="alert">
                    <div className="wb-ai-proposal__warnings-title">
                        <FiAlertTriangle />
                        <span>Cảnh báo ({warnings.length})</span>
                    </div>
                    <ul>
                        {warnings.map((w, idx) => (
                            <li key={idx}>{w}</li>
                        ))}
                    </ul>
                </div>
            )}

            {applyError && (
                <div className="wb-ai-error" role="alert">
                    <FiAlertCircle />
                    <div className="wb-ai-error__body">
                        <span>{applyError.message}</span>
                        {applyError.isVersionConflict && onReloadDraft && (
                            <div className="wb-ai-error__actions">
                                <button
                                    type="button"
                                    className="wb-tool-btn"
                                    onClick={onReloadDraft}
                                >
                                    <FiRefreshCw /> Tải lại Draft mới nhất
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {showRenderer && (
                <div className="wb-ai-proposal__canvas">
                    <WebsiteRenderer
                        document={proposal.document}
                        mode="preview"
                        device={device}
                        liveData={liveData}
                    />
                </div>
            )}

            {proposal.mode === "generate" && !isApplied && proposalPageType === "landing" && onCreateNewPage && (
                <div className="wb-ai-newpage-wrap">
                    {!showNewPageForm ? (
                        <button
                            type="button"
                            className="wb-tool-btn"
                            disabled={isApplying}
                            onClick={() => setShowNewPageForm(true)}
                        >
                            <FiPlus />
                            <span>Tạo Landing Page mới từ Proposal</span>
                        </button>
                    ) : (
                        <div className="wb-ai-newpage-form">
                            <input
                                type="text"
                                value={newPageName}
                                onChange={(e) => setNewPageName(e.target.value)}
                                placeholder="Tên trang mới"
                                disabled={isApplying}
                                aria-label="Tên trang mới"
                            />
                            <input
                                type="text"
                                value={newPageSlug}
                                onChange={(e) => setNewPageSlug(e.target.value)}
                                placeholder="slug-trang-moi"
                                disabled={isApplying}
                                aria-label="Slug trang mới"
                            />
                            <div className="wb-ai-error__actions">
                                <button
                                    type="button"
                                    className="wb-btn-primary wb-btn-sm"
                                    disabled={isApplying || !newPageName.trim() || !newPageSlug.trim()}
                                    onClick={() =>
                                        onCreateNewPage({
                                            name: newPageName.trim(),
                                            slug: newPageSlug.trim()
                                        })
                                    }
                                >
                                    {isApplying ? "Đang tạo trang..." : "Xác nhận tạo trang"}
                                </button>
                                <button
                                    type="button"
                                    className="wb-tool-btn"
                                    disabled={isApplying}
                                    onClick={() => setShowNewPageForm(false)}
                                >
                                    Hủy
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}

            <div className="wb-ai-proposal__actions">
                <button
                    type="button"
                    className="wb-tool-btn"
                    onClick={onDiscard}
                    disabled={isApplying}
                >
                    <FiTrash2 />
                    <span>{isApplied ? "Đóng Proposal" : "Hủy bỏ Proposal"}</span>
                </button>

                {onApplyToCurrentPage && (
                    <button
                        type="button"
                        className="wb-btn-primary wb-btn-sm"
                        disabled={!canApplyToCurrent}
                        onClick={() => onApplyToCurrentPage(proposal)}
                    >
                        <FiCheck />
                        <span>
                            {isApplying
                                ? "Đang áp dụng..."
                                : isApplied
                                ? "Đã áp dụng vào Draft"
                                : "Áp dụng vào Draft"}
                        </span>
                    </button>
                )}
            </div>
        </div>
    );
}

export default AiProposalPreview;
