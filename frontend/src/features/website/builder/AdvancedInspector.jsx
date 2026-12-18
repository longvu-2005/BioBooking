import { useMemo } from "react";
import { FiEye, FiEyeOff, FiMonitor, FiSmartphone, FiTablet } from "react-icons/fi";
import { getApplicablePropertiesForNode } from "../design/stylePropertyRegistry";
import { resolveInspectorPropertyState } from "../engine/styleUpdateEngine";
import { isNodeVisibleOnDevice } from "../renderer/styleUtils";
import { NumericStyleControl, StyleFieldHeader } from "./StyleControlPrimitives";

const SHADOW_LABELS = {
    none: "Không có (none)",
    sm: "Nhẹ (sm)",
    md: "Vừa (md)",
    lg: "Đậm (lg)",
    "soft-purple": "Tím dịu (soft-purple)"
};

const VISIBILITY_DEVICES = [
    { key: "desktop", label: "Desktop", Icon: FiMonitor },
    { key: "tablet", label: "Tablet", Icon: FiTablet },
    { key: "mobile", label: "Mobile", Icon: FiSmartphone }
];

function AdvancedInspector({
    node,
    nodeKind,
    device,
    onUpdateStyle,
    onResetStyle,
    onUpdateVisibility
}) {
    const nodeType = nodeKind === "section" ? "section" : node?.type;

    const effectProps = useMemo(
        () => getApplicablePropertiesForNode(nodeType, "effects"),
        [nodeType]
    );

    const isHiddenOnActiveDevice = !isNodeVisibleOnDevice(node?.visibility, device);

    const renderControl = (propDef, state) => {
        const disabled = !state.isResponsiveEditable;

        if (propDef.valueType === "enum") {
            return (
                <select
                    className="wb-style-select"
                    value={String(state.value)}
                    disabled={disabled}
                    aria-label={propDef.label}
                    onChange={(e) => onUpdateStyle(propDef.key, e.target.value)}
                >
                    {propDef.allowedValues.map((val) => (
                        <option key={val} value={val}>
                            {SHADOW_LABELS[val] || val}
                        </option>
                    ))}
                </select>
            );
        }

        return (
            <NumericStyleControl
                propDef={propDef}
                state={state}
                disabled={disabled}
                step={0.05}
                onCommit={onUpdateStyle}
            />
        );
    };

    return (
        <div className="wb-style-inspector">
            <div className="wb-style-group">
                <h5 className="wb-style-group__title">Responsive Visibility</h5>
                {isHiddenOnActiveDevice && (
                    <div className="wb-visibility-alert" role="status">
                        <FiEyeOff />
                        <span>
                            Phần tử đang bị ẩn trên <strong>{device.toUpperCase()}</strong>. Chọn &ldquo;Hiển thị&rdquo; để bật lại.
                        </span>
                    </div>
                )}
                <div className="wb-style-group__body">
                    {VISIBILITY_DEVICES.map(({ key, label, Icon }) => {
                        const visible = isNodeVisibleOnDevice(node?.visibility, key);
                        const isCurrentDevice = device === key;
                        return (
                            <div
                                key={key}
                                className={`wb-visibility-row ${isCurrentDevice ? "is-current-device" : ""}`}
                            >
                                <div className="wb-visibility-row__label">
                                    <Icon aria-hidden="true" />
                                    <span>{label}</span>
                                    {isCurrentDevice && (
                                        <span className="wb-style-badge wb-style-badge--override">Đang xem</span>
                                    )}
                                </div>
                                <div className="wb-segmented wb-visibility-toggle" role="group" aria-label={`Hiển thị trên ${label}`}>
                                    <button
                                        type="button"
                                        className={`wb-segmented__btn wb-segmented__btn--text ${visible ? "is-active" : ""}`}
                                        aria-pressed={visible}
                                        onClick={() => onUpdateVisibility && onUpdateVisibility(key, true)}
                                    >
                                        <FiEye aria-hidden="true" />
                                        <span>Hiển thị</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={`wb-segmented__btn wb-segmented__btn--text ${!visible ? "is-active wb-visibility-btn--hidden" : ""}`}
                                        aria-pressed={!visible}
                                        onClick={() => onUpdateVisibility && onUpdateVisibility(key, false)}
                                    >
                                        <FiEyeOff aria-hidden="true" />
                                        <span>Ẩn</span>
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {effectProps.length > 0 && (
                <div className="wb-style-group">
                    <div className="wb-style-device-banner">
                        Đang chỉnh Effects cho thiết bị: <strong>{device.toUpperCase()}</strong>
                    </div>
                    <h5 className="wb-style-group__title">Effects</h5>
                    <div className="wb-style-group__body">
                        {effectProps.map((propDef) => {
                            const state = resolveInspectorPropertyState(node, nodeKind, propDef.key, device);
                            return (
                                <div key={propDef.key} className="wb-style-row">
                                    <StyleFieldHeader
                                        propDef={propDef}
                                        device={device}
                                        state={state}
                                        onReset={onResetStyle}
                                    />
                                    {renderControl(propDef, state)}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </div>
    );
}

export default AdvancedInspector;
