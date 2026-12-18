import { useMemo } from "react";
import {
    FiAlignCenter,
    FiAlignJustify,
    FiAlignLeft,
    FiAlignRight
} from "react-icons/fi";
import {
    FONT_FAMILY_OPTIONS,
    getApplicablePropertiesForNode,
    getStylePropertyDefinition
} from "../design/stylePropertyRegistry";
import { resolveInspectorPropertyState } from "../engine/styleUpdateEngine";
import {
    ColorStyleControl,
    NumericStyleControl,
    StyleFieldHeader
} from "./StyleControlPrimitives";

const TEXT_ALIGN_OPTIONS = [
    { value: "left", label: "Trái", Icon: FiAlignLeft },
    { value: "center", label: "Giữa", Icon: FiAlignCenter },
    { value: "right", label: "Phải", Icon: FiAlignRight },
    { value: "justify", label: "Đều", Icon: FiAlignJustify }
];

const TEXT_DECORATION_OPTIONS = [
    { value: "none", label: "Mặc định" },
    { value: "underline", label: "Gạch chân" },
    { value: "line-through", label: "Gạch ngang" }
];

function TypographyColorInspector({ node, nodeKind, device, theme, onUpdateStyle, onResetStyle }) {
    const nodeType = nodeKind === "section" ? "section" : node?.type;

    const typographyProps = useMemo(
        () => getApplicablePropertiesForNode(nodeType, "typography"),
        [nodeType]
    );

    const colorProps = useMemo(() => {
        const list = [];
        const textColorDef = getStylePropertyDefinition("color");
        if (textColorDef && textColorDef.applicableTypes.includes(nodeType)) {
            list.push(textColorDef);
        }
        const bgColorDef = getStylePropertyDefinition("backgroundColor");
        if (bgColorDef && bgColorDef.applicableTypes.includes(nodeType)) {
            list.push(bgColorDef);
        }
        return list;
    }, [nodeType]);

    if (typographyProps.length === 0 && colorProps.length === 0) {
        return null;
    }

    const renderTypographyControl = (propDef) => {
        const state = resolveInspectorPropertyState(node, nodeKind, propDef.key, device);
        const disabled = !state.isResponsiveEditable;

        if (propDef.key === "fontFamily") {
            return (
                <select
                    className="wb-style-select"
                    value={state.value}
                    disabled={disabled}
                    aria-label={propDef.label}
                    onChange={(e) => onUpdateStyle(propDef.key, e.target.value)}
                >
                    {FONT_FAMILY_OPTIONS.map((font) => (
                        <option key={font} value={font}>
                            {font === "inherit" ? "Mặc định (Inherit)" : font}
                        </option>
                    ))}
                </select>
            );
        }

        if (propDef.key === "fontWeight") {
            return (
                <select
                    className="wb-style-select"
                    value={String(state.value)}
                    disabled={disabled}
                    aria-label={propDef.label}
                    onChange={(e) => onUpdateStyle(propDef.key, e.target.value)}
                >
                    {propDef.allowedValues.map((w) => (
                        <option key={w} value={w}>
                            {w}
                        </option>
                    ))}
                </select>
            );
        }

        if (propDef.key === "textAlign") {
            return (
                <div className="wb-segmented" role="group" aria-label={propDef.label}>
                    {TEXT_ALIGN_OPTIONS.map((opt) => {
                        const Icon = opt.Icon;
                        return (
                            <button
                                key={opt.value}
                                type="button"
                                disabled={disabled}
                                className={`wb-segmented__btn ${state.value === opt.value ? "is-active" : ""}`}
                                title={opt.label}
                                aria-label={opt.label}
                                aria-pressed={state.value === opt.value}
                                onClick={() => onUpdateStyle("textAlign", opt.value)}
                            >
                                <Icon />
                            </button>
                        );
                    })}
                </div>
            );
        }

        if (propDef.key === "textDecoration") {
            return (
                <div className="wb-segmented" role="group" aria-label={propDef.label}>
                    {TEXT_DECORATION_OPTIONS.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            disabled={disabled}
                            className={`wb-segmented__btn wb-segmented__btn--text ${state.value === opt.value ? "is-active" : ""}`}
                            aria-pressed={state.value === opt.value}
                            onClick={() => onUpdateStyle("textDecoration", opt.value)}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            );
        }

        const step = propDef.key === "lineHeight" ? 0.1 : propDef.key === "letterSpacing" ? 0.5 : 1;
        return (
            <NumericStyleControl
                propDef={propDef}
                state={state}
                disabled={disabled}
                step={step}
                onCommit={onUpdateStyle}
            />
        );
    };

    return (
        <>
            {typographyProps.length > 0 && (
                <div className="wb-style-group">
                    <h5 className="wb-style-group__title">Typography</h5>
                    <div className="wb-style-group__body">
                        {typographyProps.map((propDef) => {
                            const state = resolveInspectorPropertyState(node, nodeKind, propDef.key, device);
                            return (
                                <div key={propDef.key} className="wb-style-row">
                                    <StyleFieldHeader
                                        propDef={propDef}
                                        device={device}
                                        state={state}
                                        onReset={onResetStyle}
                                    />
                                    {renderTypographyControl(propDef)}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {colorProps.length > 0 && (
                <div className="wb-style-group">
                    <h5 className="wb-style-group__title">Colors</h5>
                    <div className="wb-style-group__body">
                        {colorProps.map((propDef) => {
                            const state = resolveInspectorPropertyState(node, nodeKind, propDef.key, device);
                            return (
                                <div key={propDef.key} className="wb-style-row">
                                    <StyleFieldHeader
                                        propDef={propDef}
                                        device={device}
                                        state={state}
                                        onReset={onResetStyle}
                                    />
                                    <ColorStyleControl
                                        propDef={propDef}
                                        state={state}
                                        disabled={!state.isResponsiveEditable}
                                        theme={theme}
                                        allowTransparent={propDef.key === "backgroundColor"}
                                        onCommit={onUpdateStyle}
                                    />
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}
        </>
    );
}

export default TypographyColorInspector;
