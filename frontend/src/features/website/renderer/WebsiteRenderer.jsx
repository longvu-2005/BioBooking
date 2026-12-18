import EmptyCanvas from "./EmptyCanvas";
import SectionDropSlot from "./SectionDropSlot";
import SectionRenderer from "./SectionRenderer";
import "./WebsiteRenderer.css";

function WebsiteRenderer({
    document,
    device = "desktop",
    mode = "builder",
    showHiddenElements = true,
    selectedNodeId = null,
    onSelectNode = null,
    liveData = null,
    dnd = null
}) {
    const sections = Array.isArray(document?.sections) ? document.sections : [];

    if (sections.length === 0) {
        return <EmptyCanvas mode={mode} />;
    }

    return (
        <div className={`wb-renderer wb-renderer--${mode} wb-renderer--${device}`}>
            {sections.map((section, idx) => (
                <div key={section?.id || `section_wrap_${idx}`} className="wb-renderer__section-wrap">
                    {mode === "builder" && dnd && <SectionDropSlot index={idx} dnd={dnd} />}
                    <SectionRenderer
                        section={section}
                        index={idx}
                        totalSections={sections.length}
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
            {mode === "builder" && dnd && <SectionDropSlot index={sections.length} dnd={dnd} />}
        </div>
    );
}

export default WebsiteRenderer;
