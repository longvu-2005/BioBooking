import { useMemo } from "react";
import { getApplicablePropertiesForNode } from "../design/stylePropertyRegistry";
import { resolveInspectorPropertyState } from "../engine/styleUpdateEngine";
import { getComponentDefinition } from "../registry/componentRegistry";
import { NumericStyleControl, StyleFieldHeader } from "./StyleControlPrimitives";

const FLEX_ONLY_KEYS = new Set(["direction", "flexWrap"]);
const GRID_ONLY_KEYS = new Set(["columns", "gridRows"]);
const CONTAINER_ALIGNMENT_KEYS = new Set(["align", "justify", "rowGap", "columnGap"]);

function LayoutInspector({ node, nodeKind, device, onUpdateStyle, onResetStyle }) {
    const nodeType = nodeKind === "section" ? "section" : node?.type;
    const compDef = nodeKind === "section" ? null : getComponentDefinition(nodeType);
    const supportedLayouts = useMemo(
        () => (nodeKind === "section" ? ["flex", "grid", "block"] : compDef?.supportedLayout || []),
        [nodeKind, compDef]
    );

    const rawLayoutProps = useMemo(
        () => getApplicablePropertiesForNode(nodeType, "layout").filter((p) => p.key !== "gap"),
        [nodeType]
    );

    const displayState = resolveInspectorPropertyState(node, nodeKind, "display", device);
    const effectiveDisplay =
        nodeType === "Grid"
            ? "grid"
            : displayState.value || (supportedLayouts.includes("flex") ? "flex" : supportedLayouts[0]);

    const visibleProps = useMemo(() => {
        return rawLayoutProps.filter((propDef) => {
            if (propDef.key === "display") {
                // Grid component only supports grid layout, no display switcher needed
                return supportedLayouts.length > 1;
            }
            if (FLEX_ONLY_KEYS.has(propDef.key)) {
                return supportedLayouts.includes("flex") && effectiveDisplay === "flex";
            }
            if (GRID_ONLY_KEYS.has(propDef.key)) {
                if (!supportedLayouts.includes("grid")) return false;
                if (nodeKind === "section" || nodeType === "Columns" || nodeType === "Grid") {
                    return effectiveDisplay === "grid";
                }
                // Gallery, Services, Pricing always support columns regardless of display selector
                return true;
            }
            if (CONTAINER_ALIGNMENT_KEYS.has(propDef.key)) {
                return effectiveDisplay === "flex" || effectiveDisplay === "grid";
            }
            return true;
        });
    }, [rawLayoutProps, supportedLayouts, effectiveDisplay, nodeKind, nodeType]);

    if (rawLayoutProps.length === 0) {
        return (
            <div className="wb-inspector-empty-sub">
                Phần tử này sử dụng bố cục mặc định, không có tùy chọn Layout riêng.
            </div>
        );
    }

    const renderControl = (propDef, state) => {
        const disabled = !state.isResponsiveEditable;

        if (propDef.valueType === "enum") {
            const options =
                propDef.key === "display"
                    ? propDef.allowedValues.filter((val) => supportedLayouts.includes(val))
                    : propDef.allowedValues;
            return (
                <select
                    className="wb-style-select"
                    value={String(state.value)}
                    disabled={disabled}
                    aria-label={propDef.label}
                    onChange={(e) => onUpdateStyle(propDef.key, e.target.value)}
                >
                    {options.map((val) => (
                        <option key={val} value={val}>
                            {val}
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
                onCommit={onUpdateStyle}
            />
        );
    };

    return (
        <div className="wb-style-inspector">
            <div className="wb-style-device-banner">
                Đang chỉnh Layout cho thiết bị: <strong>{device.toUpperCase()}</strong>
            </div>
            <div className="wb-style-group">
                <h5 className="wb-style-group__title">Layout ({effectiveDisplay || "default"})</h5>
                <div className="wb-style-group__body">
                    {visibleProps.map((propDef) => {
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

export default LayoutInspector;
