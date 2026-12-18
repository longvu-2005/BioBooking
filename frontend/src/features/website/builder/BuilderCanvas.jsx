import { FiPlus } from "react-icons/fi";
import WebsiteRenderer from "../renderer/WebsiteRenderer";

function BuilderCanvas({
    document,
    device,
    isPreviewMode,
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
                <span>
                    Thiết bị: <strong>{device.toUpperCase()}</strong>
                    {device === "desktop" ? " (Full)" : device === "tablet" ? " (768px)" : " (390px)"}
                </span>
            </div>

            <div className={`wb-canvas-frame wb-canvas-frame--${device}`}>
                <WebsiteRenderer
                    document={document}
                    device={device}
                    mode={isPreviewMode ? "preview" : "builder"}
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
