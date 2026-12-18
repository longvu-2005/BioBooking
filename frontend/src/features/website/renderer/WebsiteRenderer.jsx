import EmptyCanvas from "./EmptyCanvas";
import SectionRenderer from "./SectionRenderer";
import "./WebsiteRenderer.css";

function WebsiteRenderer({
    document,
    device = "desktop",
    mode = "builder",
    selectedNodeId = null,
    onSelectNode = null,
    liveData = null
}) {
    const sections = Array.isArray(document?.sections) ? document.sections : [];

    if (sections.length === 0) {
        return <EmptyCanvas mode={mode} />;
    }

    return (
        <div className={`wb-renderer wb-renderer--${mode} wb-renderer--${device}`}>
            {sections.map((section, idx) => (
                <SectionRenderer
                    key={section?.id || `section_${idx}`}
                    section={section}
                    index={idx}
                    device={device}
                    mode={mode}
                    selectedNodeId={selectedNodeId}
                    onSelectNode={onSelectNode}
                    liveData={liveData}
                />
            ))}
        </div>
    );
}

export default WebsiteRenderer;
