import {
    FiArrowLeft,
    FiEye,
    FiMonitor,
    FiRotateCcw,
    FiRotateCw,
    FiSave,
    FiSmartphone,
    FiTablet,
    FiUploadCloud
} from "react-icons/fi";

function BuilderToolbar({
    page,
    device,
    onChangeDevice,
    isPreviewMode,
    onTogglePreview,
    onSaveDraft,
    isSaving,
    isLoadingPreview,
    onBack,
    canUndo = false,
    canRedo = false,
    onUndo,
    onRedo
}) {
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
                        {page?.isPublished ? (
                            <span className="wb-badge wb-badge--published">
                                Published v{page.publishedVersion}
                            </span>
                        ) : (
                            <span className="wb-badge wb-badge--draft">Chưa xuất bản</span>
                        )}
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
                <button
                    type="button"
                    className={`wb-tool-btn ${isPreviewMode ? "is-active" : ""}`}
                    onClick={onTogglePreview}
                    disabled={isLoadingPreview}
                >
                    <FiEye />
                    <span>{isLoadingPreview ? "Đang tải..." : isPreviewMode ? "Thoát Preview" : "Preview"}</span>
                </button>

                <button
                    type="button"
                    className="wb-btn-primary wb-btn-sm"
                    onClick={onSaveDraft}
                    disabled={isSaving}
                >
                    <FiSave />
                    <span>{isSaving ? "Đang lưu..." : "Lưu bản nháp"}</span>
                </button>

                <button
                    type="button"
                    className="wb-tool-btn wb-tool-btn--disabled"
                    disabled
                    title="Xuất bản sẽ triển khai ở Group tiếp theo"
                >
                    <FiUploadCloud />
                    <span>Publish (Sắp có)</span>
                </button>
            </div>
        </header>
    );
}

export default BuilderToolbar;
