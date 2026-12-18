import { useCallback } from "react";

function DropSlot({ containerId, index, dnd, label = null }) {
    const isActiveDrag = Boolean(dnd?.activeDrag && dnd.activeDrag.source !== "section");
    const isTargeted =
        isActiveDrag &&
        dnd?.dropTarget?.containerId === containerId &&
        dnd?.dropTarget?.index === index;

    const handleDragOver = useCallback(
        (e) => {
            if (!dnd?.activeDrag) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = dnd.activeDrag.source === "palette" ? "copy" : "move";
            dnd.onHoverDropSlot(containerId, index);
        },
        [containerId, index, dnd]
    );

    const handleDrop = useCallback(
        (e) => {
            if (!dnd?.activeDrag) return;
            e.preventDefault();
            e.stopPropagation();
            dnd.onDropAtSlot(containerId, index);
        },
        [containerId, index, dnd]
    );

    if (!isActiveDrag && !label) {
        return null;
    }

    const stateClass = isTargeted
        ? dnd.dropTarget.allowed
            ? "is-valid-target"
            : "is-invalid-target"
        : isActiveDrag
          ? "is-ready"
          : "";

    return (
        <div
            className={`wb-drop-slot ${stateClass} ${label ? "wb-drop-slot--empty-box" : ""}`}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            data-drop-container={containerId}
            data-drop-index={index}
        >
            {isTargeted ? (
                <span className="wb-drop-slot__msg">
                    {dnd.dropTarget.allowed
                        ? "Thả vào vị trí này"
                        : dnd.dropTarget.reason || "Không thể thả vào đây"}
                </span>
            ) : (
                label && <span className="wb-drop-slot__hint">{label}</span>
            )}
        </div>
    );
}

export default DropSlot;
