import { useCallback } from "react";

function SectionDropSlot({ index, dnd }) {
    const isSectionDrag = dnd?.activeDrag?.source === "section";
    const isTargeted =
        isSectionDrag &&
        dnd?.dropTarget?.kind === "section" &&
        dnd?.dropTarget?.index === index;

    const handleDragOver = useCallback(
        (e) => {
            if (!isSectionDrag) return;
            e.preventDefault();
            e.stopPropagation();
            e.dataTransfer.dropEffect = "move";
            dnd.onHoverSectionDrop(index);
        },
        [isSectionDrag, index, dnd]
    );

    const handleDrop = useCallback(
        (e) => {
            if (!isSectionDrag) return;
            e.preventDefault();
            e.stopPropagation();
            dnd.onDropSectionAt(index);
        },
        [isSectionDrag, index, dnd]
    );

    if (!isSectionDrag) {
        return null;
    }

    return (
        <div
            className={`wb-drop-slot ${isTargeted ? "is-valid-target" : "is-ready"}`}
            onDragOver={handleDragOver}
            onDrop={handleDrop}
            data-section-drop-index={index}
        >
            {isTargeted && <span className="wb-drop-slot__msg">Thả Section vào vị trí này</span>}
        </div>
    );
}

export default SectionDropSlot;
