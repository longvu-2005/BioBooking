import { FiEye, FiEyeOff, FiPlus } from "react-icons/fi";
import WebsiteRenderer from "../renderer/WebsiteRenderer";

function BuilderCanvas({
    document,
    device,
    isPreviewMode,
    showHiddenElements = true,
    onToggleShowHiddenElements,
    selectedNodeId,
    onSelectNode,
    liveData,
    dnd,
    onAddSection
}) {
    return (
        <main
            className="wb-canvas-area"
            onClick={() => {
                if (!isPreviewMode && onSelectNode) {
                    onSelectNode(null);
                }
            }}
        >
            <div className="wb-canvas-meta">
                <span>
                    Chế độ: <strong>{isPreviewMode ? "Preview (Read-only)" : "Builder Canvas"}</strong>
                </span>
                <div className="wb-canvas-meta__right">
                    {!isPreviewMode && onToggleShowHiddenElements && (
                        <button
                            type="button"
                            className={`wb-canvas-hidden-toggle ${showHiddenElements ? "is-active" : ""}`}
                            aria-pressed={showHiddenElements}
                            onClick={(e) => {
                                e.stopPropagation();
                                onToggleShowHiddenElements();
                            }}
                            title="Bật/tắt hiển thị mờ các phần tử đang ẩn trên thiết bị này"
                        >
                            {showHiddenElements ? <FiEye aria-hidden="true" /> : <FiEyeOff aria-hidden="true" />}
                            <span>{showHiddenElements ? "Đang hiện phần tử ẩn" : "Đang ẩn phần tử tắt"}</span>
                        </button>
                    )}
                    <span>
                        Thiết bị: <strong>{device.toUpperCase()}</strong>
                        {device === "desktop" ? " (Full)" : device === "tablet" ? " (768px)" : " (390px)"}
                    </span>
                </div>
            </div>

            <div className={`wb-canvas-frame wb-canvas-frame--${device}`}>
                <WebsiteRenderer
                    document={document}
                    device={device}
                    mode={isPreviewMode ? "preview" : "builder"}
                    showHiddenElements={showHiddenElements}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={onSelectNode}
                    liveData={liveData}
                    dnd={isPreviewMode ? null : dnd}
                />

                {!isPreviewMode && onAddSection && (
                    <div className="wb-canvas-add-section">
                        <button
                            type="button"
                            className="wb-btn-secondary wb-btn-sm"
                            onClick={(e) => {
                                e.stopPropagation();
                                onAddSection();
                            }}
                        >
                            <FiPlus /> Thêm Section mới
                        </button>
                    </div>
                )}
            </div>
        </main>
    );
}

export default BuilderCanvas;
