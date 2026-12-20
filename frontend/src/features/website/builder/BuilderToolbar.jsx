import {
    FiArrowLeft,
    FiClock,
    FiEye,
    FiEyeOff,
    FiMonitor,
    FiRotateCcw,
    FiRotateCw,
    FiSave,
    FiSmartphone,
    FiTablet,
    FiUploadCloud,
    FiZap
} from "react-icons/fi";
import { derivePublishedStatus } from "../engine/versioningActions";

function BuilderToolbar({
    page,
    device,
    onChangeDevice,
    isPreviewMode,
    onTogglePreview,
    onSaveDraft,
    isSaving,
    saveState = "saved",
    isDirty = false,
    onOpenPublish,
    isPublishing = false,
    onOpenUnpublish,
    isUnpublishing = false,
    lastPublishedDraftVersion = null,
    onOpenVersionHistory,
    isLoadingPreview,
    onBack,
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo,
    isAiPanelOpen = false,
    onToggleAiPanel
}) {
    const publishedStatus = derivePublishedStatus({
        page,
        isDirty,
        lastPublishedDraftVersion
    });

    return (
        <header className="wb-toolbar">
            <div className="wb-toolbar__left">
                <button
                    type="button"
                    className="wb-tool-btn"
                    onClick={onBack}
                    title="Quay lại danh sách trang"
                >
                    <FiArrowLeft />
                    <span>Quay lại</span>
                </button>

                <div className="wb-toolbar__title-group">
                    <span className="wb-toolbar__page-name">{page?.name || "Đang tải..."}</span>
                    <div className="wb-toolbar__badges">
                        <span className="wb-badge wb-badge--draft">Draft v{page?.draftVersion ?? 1}</span>
                        <span className={`wb-save-pill is-${saveState}`} aria-live="polite">
                            {saveState === "saving"
                                ? "Đang lưu..."
                                : saveState === "conflict"
                                ? "Xung đột (409)"
                                : saveState === "error"
                                ? "Lỗi lưu"
                                : saveState === "dirty"
                                ? "Chưa lưu"
                                : "Đã lưu"}
                        </span>
                        <span
                            className={`wb-badge ${
                                publishedStatus.kind === "published"
                                    ? "wb-badge--published"
                                    : publishedStatus.kind === "published_with_pending_draft"
                                    ? "wb-badge--pending-pub"
                                    : "wb-badge--draft"
                            }`}
                        >
                            {publishedStatus.label}
                        </span>
                    </div>
                </div>
            </div>

            <div className="wb-toolbar__center">
                <div className="wb-device-switch" role="group" aria-label="Responsive Preview">
                    <button
                        type="button"
                        className={`wb-device-btn ${device === "desktop" ? "is-active" : ""}`}
                        onClick={() => onChangeDevice("desktop")}
                        title="Desktop"
                    >
                        <FiMonitor />
                        <span>Desktop</span>
                    </button>
                    <button
                        type="button"
                        className={`wb-device-btn ${device === "tablet" ? "is-active" : ""}`}
                        onClick={() => onChangeDevice("tablet")}
                        title="Tablet (768px)"
                    >
                        <FiTablet />
                        <span>Tablet</span>
                    </button>
                    <button
                        type="button"
                        className={`wb-device-btn ${device === "mobile" ? "is-active" : ""}`}
                        onClick={() => onChangeDevice("mobile")}
                        title="Mobile (390px)"
                    >
                        <FiSmartphone />
                        <span>Mobile</span>
                    </button>
                </div>

                <div className="wb-history-group">
                    <button
                        type="button"
                        className="wb-tool-btn"
                        disabled={!canUndo || isPreviewMode}
                        onClick={onUndo}
                        aria-label="Hoàn tác"
                        title={canUndo ? "Hoàn tác (Ctrl+Z)" : "Không có thao tác để hoàn tác"}
                    >
                        <FiRotateCcw />
                    </button>
                    <button
                        type="button"
                        className="wb-tool-btn"
                        disabled={!canRedo || isPreviewMode}
                        onClick={onRedo}
                        aria-label="Làm lại"
                        title={canRedo ? "Làm lại (Ctrl+Shift+Z)" : "Không có thao tác để làm lại"}
                    >
                        <FiRotateCw />
                    </button>
                </div>
            </div>

            <div className="wb-toolbar__right">
                {onToggleAiPanel && (
                    <button
                        type="button"
                        className={`wb-tool-btn ${isAiPanelOpen ? "is-active" : ""}`}
                        onClick={onToggleAiPanel}
                        disabled={!page}
                        title="Mở AI Website Assistant"
                    >
                        <FiZap />
                        <span>AI Assistant</span>
                    </button>
                )}

                <button
                    type="button"
                    className={`wb-tool-btn ${isPreviewMode ? "is-active" : ""}`}
                    onClick={onTogglePreview}
                    disabled={isLoadingPreview}
                >
                    <FiEye />
                    <span>
                        {isLoadingPreview
                            ? "Đang tải..."
                            : isPreviewMode
                            ? "Thoát Preview"
                            : "Draft Preview"}
                    </span>
                </button>

                <button
                    type="button"
                    className="wb-tool-btn"
                    onClick={onOpenVersionHistory}
                    disabled={!page}
                    title="Xem lịch sử các phiên bản đã xuất bản"
                >
                    <FiClock />
                    <span>Lịch sử</span>
                </button>

                <button
                    type="button"
                    className="wb-btn-primary wb-btn-sm"
                    onClick={onSaveDraft}
                    disabled={isSaving || (!isDirty && saveState === "saved")}
                >
                    <FiSave />
                    <span>{isSaving ? "Đang lưu..." : isDirty ? "Lưu bản nháp *" : "Lưu bản nháp"}</span>
                </button>

                <button
                    type="button"
                    className="wb-btn-primary wb-btn-sm wb-btn-publish"
                    onClick={onOpenPublish}
                    disabled={!page || isSaving || isPublishing || isUnpublishing}
                    title="Xuất bản bản nháp lên website công khai"
                >
                    <FiUploadCloud />
                    <span>{isPublishing ? "Đang xuất bản..." : "Publish"}</span>
                </button>

                {page?.isPublished && (
                    <button
                        type="button"
                        className="wb-tool-btn"
                        onClick={onOpenUnpublish}
                        disabled={isSaving || isPublishing || isUnpublishing}
                        title="Hủy xuất bản trang khỏi website công khai"
                    >
                        <FiEyeOff />
                        <span>{isUnpublishing ? "Đang hủy..." : "Unpublish"}</span>
                    </button>
                )}
            </div>
        </header>
    );
}

export default BuilderToolbar;
