import ComponentRenderer from "./ComponentRenderer";

function BlockRenderer({
    node,
    parentSectionId,
    device = "desktop",
    mode = "builder",
    selectedNodeId = null,
    onSelectNode = null,
    liveData = null
}) {
    if (!node || typeof node !== "object") {
        return null;
    }

    const isSelected = mode === "builder" && selectedNodeId === node.id;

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

    const renderChildren = (children) =>
        children.map((child, idx) => (
            <BlockRenderer
                key={child?.id || `child_${idx}`}
                node={child}
                parentSectionId={parentSectionId}
                device={device}
                mode={mode}
                selectedNodeId={selectedNodeId}
                onSelectNode={onSelectNode}
                liveData={liveData}
            />
        ));

    if (mode !== "builder") {
        return (
            <ComponentRenderer
                node={node}
                device={device}
                mode={mode}
                liveData={liveData}
                renderChildren={renderChildren}
            />
        );
    }

    return (
        <div
            className={`wb-block-wrapper ${isSelected ? "is-selected" : ""}`}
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
                <span>{node.type}</span>
                <code>#{node.id}</code>
            </div>
            <ComponentRenderer
                node={node}
                device={device}
                mode={mode}
                liveData={liveData}
                renderChildren={renderChildren}
            />
        </div>
    );
}

export default BlockRenderer;
