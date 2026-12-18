import { FiArrowDown, FiArrowUp, FiCopy, FiMove, FiTrash2 } from "react-icons/fi";
import ComponentRenderer from "./ComponentRenderer";
import DropSlot from "./DropSlot";

function BlockRenderer({
    node,
    parentSectionId,
    device = "desktop",
    mode = "builder",
    showHiddenElements = true,
    selectedNodeId = null,
    onSelectNode = null,
    liveData = null,
    dnd = null
}) {
    if (!node || typeof node !== "object") {
        return null;
    }

    const isSelected = mode === "builder" && selectedNodeId === node.id;
    const isDragging = mode === "builder" && dnd?.activeDrag?.source === "canvas" && dnd?.activeDrag?.nodeId === node.id;

    const handleSelect = (e) => {
        if (mode !== "builder" || !onSelectNode) return;
        e.stopPropagation();
        onSelectNode({
            kind: "component",
            id: node.id,
            parentSectionId,
            node
        });
    };

    const handleDragStart = (e) => {
        if (mode !== "builder" || !dnd?.onStartDragCanvas) return;
        e.stopPropagation();
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData(
            "application/x-longbio-dnd",
            JSON.stringify({ source: "canvas", nodeId: node.id })
        );
        dnd.onStartDragCanvas(node.id);
    };

    const handleDragEnd = (e) => {
        if (mode !== "builder" || !dnd?.onEndDrag) return;
        e.stopPropagation();
        dnd.onEndDrag();
    };

    const renderChildren = (children, containerId = node.id) => {
        if (mode !== "builder" || !dnd) {
            return children.map((child, idx) => (
                <BlockRenderer
                    key={child?.id || `child_${idx}`}
                    node={child}
                    parentSectionId={parentSectionId}
                    device={device}
                    mode={mode}
                    showHiddenElements={showHiddenElements}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={onSelectNode}
                    liveData={liveData}
                    dnd={dnd}
                />
            ));
        }

        return (
            <>
                {children.map((child, idx) => (
                    <div key={child?.id || `child_wrap_${idx}`} className="wb-child-slot-item">
                        <DropSlot containerId={containerId} index={idx} dnd={dnd} />
                        <BlockRenderer
                            node={child}
                            parentSectionId={parentSectionId}
                            device={device}
                            mode={mode}
                            showHiddenElements={showHiddenElements}
                            selectedNodeId={selectedNodeId}
                            onSelectNode={onSelectNode}
                            liveData={liveData}
                            dnd={dnd}
                        />
                    </div>
                ))}
                <DropSlot containerId={containerId} index={children.length} dnd={dnd} />
            </>
        );
    };

    if (mode !== "builder") {
        return (
            <ComponentRenderer
                node={node}
                device={device}
                mode={mode}
                showHiddenElements={showHiddenElements}
                liveData={liveData}
                renderChildren={renderChildren}
            />
        );
    }

    return (
        <div
            className={`wb-block-wrapper ${isSelected ? "is-selected" : ""} ${isDragging ? "is-dragging" : ""}`}
            draggable={Boolean(dnd)}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onClick={handleSelect}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleSelect(e);
                }
            }}
        >
            <div className="wb-block-wrapper__label">
                <span className="wb-block-wrapper__title">
                    <FiMove className="wb-block-wrapper__drag-icon" aria-hidden="true" />
                    <span>{node.type}</span>
                    <code>#{node.id}</code>
                </span>
                <div className="wb-block-actions">
                    {dnd?.onMoveComponentOffset && (
                        <>
                            <button
                                type="button"
                                className="wb-block-action-btn"
                                title={`Đưa ${node.type} lên (Alt+↑)`}
                                aria-label={`Đưa ${node.type} lên`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    dnd.onMoveComponentOffset(node.id, -1);
                                }}
                            >
                                <FiArrowUp />
                            </button>
                            <button
                                type="button"
                                className="wb-block-action-btn"
                                title={`Đưa ${node.type} xuống (Alt+↓)`}
                                aria-label={`Đưa ${node.type} xuống`}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    dnd.onMoveComponentOffset(node.id, 1);
                                }}
                            >
                                <FiArrowDown />
                            </button>
                        </>
                    )}
                    {dnd?.onDuplicateComponent && (
                        <button
                            type="button"
                            className="wb-block-action-btn"
                            title={`Nhân bản ${node.type}`}
                            aria-label={`Nhân bản ${node.type}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                dnd.onDuplicateComponent(node.id);
                            }}
                        >
                            <FiCopy />
                        </button>
                    )}
                    {dnd?.onDeleteComponent && (
                        <button
                            type="button"
                            className="wb-block-delete-btn"
                            title={`Xóa ${node.type}`}
                            aria-label={`Xóa ${node.type}`}
                            onClick={(e) => {
                                e.stopPropagation();
                                dnd.onDeleteComponent(node.id);
                            }}
                        >
                            <FiTrash2 />
                        </button>
                    )}
                </div>
            </div>
            <ComponentRenderer
                node={node}
                device={device}
                mode={mode}
                showHiddenElements={showHiddenElements}
                liveData={liveData}
                renderChildren={renderChildren}
                dnd={dnd}
            />
        </div>
    );
}

export default BlockRenderer;
