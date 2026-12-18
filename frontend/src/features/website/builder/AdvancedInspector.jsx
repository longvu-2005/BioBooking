import { useMemo } from "react";
import { getApplicablePropertiesForNode } from "../design/stylePropertyRegistry";
import { resolveInspectorPropertyState } from "../engine/styleUpdateEngine";
import { NumericStyleControl, StyleFieldHeader } from "./StyleControlPrimitives";

const SHADOW_LABELS = {
    none: "Không có (none)",
    sm: "Nhẹ (sm)",
    md: "Vừa (md)",
    lg: "Đậm (lg)",
    "soft-purple": "Tím dịu (soft-purple)"
};

function AdvancedInspector({ node, nodeKind, device, onUpdateStyle, onResetStyle }) {
    const nodeType = nodeKind === "section" ? "section" : node?.type;

    const effectProps = useMemo(
        () => getApplicablePropertiesForNode(nodeType, "effects"),
        [nodeType]
    );

    if (effectProps.length === 0) {
        return (
            <div className="wb-inspector-empty-sub">
                Phần tử này không hỗ trợ thuộc tính Effects.
            </div>
        );
    }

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
            <div className="wb-style-device-banner">
                Đang chỉnh Effects cho thiết bị: <strong>{device.toUpperCase()}</strong>
            </div>
            <div className="wb-style-group">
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
        </div>
    );
}

export default AdvancedInspector;
