import { useMemo } from "react";
import {
    getApplicablePropertiesForNode,
    getStylePropertyDefinition
} from "../design/stylePropertyRegistry";
import { resolveInspectorPropertyState } from "../engine/styleUpdateEngine";
import {
    ColorStyleControl,
    DimensionStyleControl,
    NumericStyleControl,
    StyleFieldHeader
} from "./StyleControlPrimitives";

function SpacingDimensionsBorderInspector({
    node,
    nodeKind,
    device,
    theme,
    onUpdateStyle,
    onResetStyle
}) {
    const nodeType = nodeKind === "section" ? "section" : node?.type;

    const spacingProps = useMemo(() => {
        const list = [...getApplicablePropertiesForNode(nodeType, "spacing")];
        const gapDef = getStylePropertyDefinition("gap");
        if (gapDef && gapDef.applicableTypes.includes(nodeType)) {
            list.push(gapDef);
        }
        return list;
    }, [nodeType]);

    const dimensionProps = useMemo(
        () => getApplicablePropertiesForNode(nodeType, "dimensions"),
        [nodeType]
    );

    const borderProps = useMemo(
        () => getApplicablePropertiesForNode(nodeType, "border"),
        [nodeType]
    );

    if (spacingProps.length === 0 && dimensionProps.length === 0 && borderProps.length === 0) {
        return null;
    }

    const renderBorderControl = (propDef, state) => {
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
                            {val}
                        </option>
                    ))}
                </select>
            );
        }

        if (propDef.valueType === "color") {
            return (
                <ColorStyleControl
                    propDef={propDef}
                    state={state}
                    disabled={disabled}
                    theme={theme}
                    onCommit={onUpdateStyle}
                />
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
        <>
            {spacingProps.length > 0 && (
                <div className="wb-style-group">
                    <h5 className="wb-style-group__title">Spacing</h5>
                    <div className="wb-style-group__body">
                        {spacingProps.map((propDef) => {
                            const state = resolveInspectorPropertyState(node, nodeKind, propDef.key, device);
                            return (
                                <div key={propDef.key} className="wb-style-row">
                                    <StyleFieldHeader
                                        propDef={propDef}
                                        device={device}
                                        state={state}
                                        onReset={onResetStyle}
                                    />
                                    <NumericStyleControl
                                        propDef={propDef}
                                        state={state}
                                        disabled={!state.isResponsiveEditable}
                                        onCommit={onUpdateStyle}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {dimensionProps.length > 0 && (
                <div className="wb-style-group">
                    <h5 className="wb-style-group__title">Dimensions</h5>
                    <div className="wb-style-group__body">
                        {dimensionProps.map((propDef) => {
                            const state = resolveInspectorPropertyState(node, nodeKind, propDef.key, device);
                            const disabled = !state.isResponsiveEditable;
                            return (
                                <div key={propDef.key} className="wb-style-row">
                                    <StyleFieldHeader
                                        propDef={propDef}
                                        device={device}
                                        state={state}
                                        onReset={onResetStyle}
                                    />
                                    {propDef.valueType === "dimension" ? (
                                        <DimensionStyleControl
                                            propDef={propDef}
                                            state={state}
                                            disabled={disabled}
                                            onCommit={onUpdateStyle}
                                        />
                                    ) : (
                                        <NumericStyleControl
                                            propDef={propDef}
                                            state={state}
                                            disabled={disabled}
                                            onCommit={onUpdateStyle}
                                        />
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {borderProps.length > 0 && (
                <div className="wb-style-group">
                    <h5 className="wb-style-group__title">Border</h5>
                    <div className="wb-style-group__body">
                        {borderProps.map((propDef) => {
                            const state = resolveInspectorPropertyState(node, nodeKind, propDef.key, device);
                            return (
                                <div key={propDef.key} className="wb-style-row">
                                    <StyleFieldHeader
                                        propDef={propDef}
                                        device={device}
                                        state={state}
                                        onReset={onResetStyle}
                                    />
                                    {renderBorderControl(propDef, state)}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
}

export default SpacingDimensionsBorderInspector;
