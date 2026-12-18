import { FiArrowDown, FiArrowUp, FiCopy, FiMove, FiTrash2 } from "react-icons/fi";
import BlockRenderer from "./BlockRenderer";
import DropSlot from "./DropSlot";
import { isNodeVisibleOnDevice, mergeResponsiveLayout, mergeResponsiveStyles } from "./styleUtils";

function SectionRenderer({
    section,
    index,
    totalSections = 1,
    device = "desktop",
    mode = "builder",
    showHiddenElements = true,
    selectedNodeId = null,
    onSelectNode = null,
    liveData = null,
    dnd = null
}) {
    if (!section || typeof section !== "object") {
        return null;
    }

    const visible = isNodeVisibleOnDevice(section.visibility, device);
    if (!visible && (mode === "preview" || !showHiddenElements)) {
        return null;
    }

    const isSelected = mode === "builder" && selectedNodeId === section.id;
    const inlineStyles = mergeResponsiveStyles(section.styles, section.responsive, device);
    const layoutStyles = mergeResponsiveLayout(section.layout, section.responsive, device);
    const children = Array.isArray(section.children) ? section.children : [];

    const handleSelectSection = (e) => {
        if (mode !== "builder" || !onSelectNode) return;
        e.stopPropagation();
        onSelectNode({
            kind: "section",
            id: section.id,
            parentSectionId: null,
            node: section
        });
    };

    const isDraggingSection =
        mode === "builder" &&
        dnd?.activeDrag?.source === "section" &&
        dnd?.activeDrag?.sectionId === section.id;

    const handleDragStartSection = (e) => {
        if (mode !== "builder" || !dnd?.onStartDragSection) return;
        e.stopPropagation();
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(
            "application/x-longbio-dnd",
            JSON.stringify({ source: "section", sectionId: section.id })
        );
        dnd.onStartDragSection(section.id);
    };

    const handleDragEndSection = (e) => {
        if (mode !== "builder" || !dnd?.onEndDrag) return;
        e.stopPropagation();
        dnd.onEndDrag();
    };

    return (
        <section
            className={`wb-section ${isSelected ? "is-selected" : ""} ${isDraggingSection ? "is-dragging" : ""} ${!visible && mode === "builder" ? "is-hidden-on-device" : ""}`}
            style={inlineStyles}
            onClick={handleSelectSection}
        >
            {mode === "builder" && (
                <div
                    className="wb-section__header"
                    draggable={Boolean(dnd?.onStartDragSection)}
                    onDragStart={handleDragStartSection}
                    onDragEnd={handleDragEndSection}
                >
                    <span className="wb-section__badge">
                        <FiMove className="wb-section__drag-icon" aria-hidden="true" />
                        Section {index + 1} · #{section.id}
                    </span>
                    <div className="wb-section__actions">
                        {!visible && <span className="wb-device-hidden-badge">Ẩn trên {device}</span>}
                        {dnd?.onMoveSection && (
                            <>
                                <button
                                    type="button"
                                    className="wb-icon-action-btn"
                                    disabled={index === 0}
                                    title="Đưa Section lên"
                                    aria-label="Đưa Section lên"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        dnd.onMoveSection(section.id, index - 1);
                                    }}
                                >
                                    <FiArrowUp />
                                </button>
                                <button
                                    type="button"
                                    className="wb-icon-action-btn"
                                    disabled={index >= totalSections - 1}
                                    title="Đưa Section xuống"
                                    aria-label="Đưa Section xuống"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        dnd.onMoveSection(section.id, index + 2);
                                    }}
                                >
                                    <FiArrowDown />
                                </button>
                            </>
                        )}
                        {dnd?.onDuplicateSection && (
                            <button
                                type="button"
                                className="wb-icon-action-btn"
                                title="Nhân bản Section"
                                aria-label="Nhân bản Section"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    dnd.onDuplicateSection(section.id);
                                }}
                            >
                                <FiCopy />
                            </button>
                        )}
                        {dnd?.onDeleteSection && (
                            <button
                                type="button"
                                className="wb-icon-action-btn wb-icon-action-btn--danger"
                                title="Xóa Section"
                                aria-label="Xóa Section"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    dnd.onDeleteSection(section.id);
                                }}
                            >
                                <FiTrash2 />
                            </button>
                        )}
                    </div>
                </div>
            )}

            <div className="wb-section__body" style={layoutStyles}>
                {children.length > 0 ? (
                    children.map((child, idx) => (
                        <div key={child?.id || `sec_${index}_child_${idx}`} className="wb-section__item">
                            {mode === "builder" && dnd && (
                                <DropSlot containerId={section.id} index={idx} dnd={dnd} />
                            )}
                            <BlockRenderer
                                node={child}
                                parentSectionId={section.id}
                                device={device}
                                mode={mode}
                                showHiddenElements={showHiddenElements}
                                selectedNodeId={selectedNodeId}
                                onSelectNode={onSelectNode}
                                liveData={liveData}
                                dnd={dnd}
                            />
                        </div>
                    ))
                ) : mode === "builder" && dnd ? (
                    <DropSlot
                        containerId={section.id}
                        index={0}
                        dnd={dnd}
                        label="Section trống — Kéo Component vào đây"
                    />
                ) : (
                    <div className="wb-section__dropzone">
                        Khu vực Section trống
                    </div>
                )}

                {mode === "builder" && dnd && children.length > 0 && (
                    <DropSlot containerId={section.id} index={children.length} dnd={dnd} />
                )}
            </div>
        </section>
    );
}

export default SectionRenderer;
