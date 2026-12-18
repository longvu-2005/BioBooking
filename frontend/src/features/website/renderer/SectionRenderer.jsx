import BlockRenderer from "./BlockRenderer";
import { isNodeVisibleOnDevice, mergeResponsiveLayout, mergeResponsiveStyles } from "./styleUtils";

function SectionRenderer({
    section,
    index,
    device = "desktop",
    mode = "builder",
    selectedNodeId = null,
    onSelectNode = null,
    liveData = null
}) {
    if (!section || typeof section !== "object") {
        return null;
    }

    const visible = isNodeVisibleOnDevice(section.visibility, device);
    if (!visible && mode === "preview") {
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

    return (
        <section
            className={`wb-section ${isSelected ? "is-selected" : ""} ${!visible && mode === "builder" ? "is-hidden-on-device" : ""}`}
            style={inlineStyles}
            onClick={handleSelectSection}
        >
            {mode === "builder" && (
                <div className="wb-section__header">
                    <span className="wb-section__badge">
                        Section {index + 1} · #{section.id}
                    </span>
                    {!visible && <span className="wb-device-hidden-badge">Ẩn trên {device}</span>}
                </div>
            )}

            <div className="wb-section__body" style={layoutStyles}>
                {children.length > 0 ? (
                    children.map((child, idx) => (
                        <BlockRenderer
                            key={child?.id || `sec_${index}_child_${idx}`}
                            node={child}
                            parentSectionId={section.id}
                            device={device}
                            mode={mode}
                            selectedNodeId={selectedNodeId}
                            onSelectNode={onSelectNode}
                            liveData={liveData}
                        />
                    ))
                ) : (
                    <div className="wb-section__dropzone">
                        Khu vực Section trống — Sẵn sàng cho Drag & Drop (Phase 13)
                    </div>
                )}
            </div>

            {mode === "builder" && children.length > 0 && (
                <div className="wb-section__dropzone-hint">
                    Vùng thả Component (Phase 13)
                </div>
            )}
        </section>
    );
}

export default SectionRenderer;
