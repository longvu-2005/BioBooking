import { useMemo, useState } from "react";
import { FiRotateCcw } from "react-icons/fi";
import { validateStylePropertyValue } from "../design/stylePropertyRegistry";

const BASE_COLOR_SWATCHES = ["#111827", "#4b5563", "#ffffff", "#faf5ff", "#7c3aed", "#db2777"];
const HEX6_REGEX = /^#[0-9a-f]{6}$/i;

function toPickerHex(value, fallback = "#111827") {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    if (HEX6_REGEX.test(trimmed)) return trimmed;
    if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
        const [, r, g, b] = trimmed.match(/^#(.)(.)(.)$/);
        return `#${r}${r}${g}${g}${b}${b}`;
    }
    return fallback;
}

export function StyleFieldHeader({ propDef, device, state, onReset }) {
    const isBp = device === "tablet" || device === "mobile";
    const showDesktopOnlyBadge = isBp && !state.isResponsiveEditable;
    const showOverrideBadge = isBp && state.isResponsiveEditable && state.hasExplicitValue;
    const showInheritedBadge = isBp && state.isResponsiveEditable && state.isInherited;

    return (
        <div className="wb-style-row__head">
            <span className="wb-style-row__label">{propDef.label}</span>
            <div className="wb-style-row__meta">
                {showDesktopOnlyBadge && (
                    <span className="wb-style-badge wb-style-badge--muted" title="Thuộc tính này chỉ chỉnh trên Desktop">
                        Desktop only
                    </span>
                )}
                {showOverrideBadge && (
                    <span className="wb-style-badge wb-style-badge--override">Override</span>
                )}
                {showInheritedBadge && (
                    <span className="wb-style-badge wb-style-badge--inherited">Kế thừa</span>
                )}
                {state.hasExplicitValue && state.isResponsiveEditable && (
                    <button
                        type="button"
                        className="wb-style-reset-btn"
                        onClick={() => onReset(propDef.key)}
                        title={isBp ? `Đặt lại override ${device} về giá trị gốc` : "Đặt lại về mặc định"}
                        aria-label={`Đặt lại ${propDef.label}`}
                    >
                        <FiRotateCcw />
                    </button>
                )}
            </div>
        </div>
    );
}

export function NumericStyleControl({ propDef, state, disabled, step = 1, onCommit }) {
    const [editingValue, setEditingValue] = useState(null);
    const [error, setError] = useState("");
    const displayValue = editingValue ?? String(state.value ?? propDef.defaultValue);

    const handleChange = (e) => {
        const raw = e.target.value;
        if (raw.trim() === "") {
            setEditingValue(raw);
            setError(`Nhập số từ ${propDef.min} đến ${propDef.max}.`);
            return;
        }
        const parsed = Number(raw);
        const check = validateStylePropertyValue(propDef.key, parsed);
        if (!check.valid) {
            setEditingValue(raw);
            setError(check.reason);
            return;
        }
        setEditingValue(raw);
        setError("");
        onCommit(propDef.key, check.normalized);
    };

    const handleBlur = () => {
        setEditingValue(null);
        setError("");
    };

    return (
        <div className="wb-style-control">
            <div className="wb-number-input-wrap">
                <input
                    type="number"
                    className="wb-style-input"
                    value={displayValue}
                    min={propDef.min}
                    max={propDef.max}
                    step={step}
                    disabled={disabled}
                    aria-label={propDef.label}
                    onChange={handleChange}
                    onBlur={handleBlur}
                />
                {propDef.unit && <span className="wb-style-unit">{propDef.unit}</span>}
            </div>
            {error && <div className="wb-style-error">{error}</div>}
        </div>
    );
}

export function DimensionStyleControl({ propDef, state, disabled, onCommit }) {
    const [editingValue, setEditingValue] = useState(null);
    const [error, setError] = useState("");

    const keywords = propDef.allowedKeywords || [];
    const isNumericMode = typeof state.value === "number" || editingValue !== null;
    const selectMode = isNumericMode ? "__custom__" : String(state.value ?? propDef.defaultValue);
    const numericDisplay = editingValue ?? (typeof state.value === "number" ? String(state.value) : "");

    const handleModeChange = (e) => {
        const nextMode = e.target.value;
        if (nextMode === "__custom__") {
            const fallbackNum = typeof state.value === "number" ? state.value : propDef.min;
            setEditingValue(String(fallbackNum));
            setError("");
            onCommit(propDef.key, fallbackNum);
            return;
        }
        setEditingValue(null);
        setError("");
        onCommit(propDef.key, nextMode);
    };

    const handleNumberChange = (e) => {
        const raw = e.target.value;
        setEditingValue(raw);
        if (raw.trim() === "") {
            setError(`Nhập số từ ${propDef.min} đến ${propDef.max}.`);
            return;
        }
        const parsed = Number(raw);
        const check = validateStylePropertyValue(propDef.key, parsed);
        if (!check.valid) {
            setError(check.reason);
            return;
        }
        setError("");
        onCommit(propDef.key, check.normalized);
    };

    const handleBlur = () => {
        setEditingValue(null);
        setError("");
    };

    return (
        <div className="wb-style-control">
            <div className="wb-dimension-control">
                <select
                    className="wb-style-select"
                    value={selectMode}
                    disabled={disabled}
                    aria-label={`${propDef.label} chế độ`}
                    onChange={handleModeChange}
                >
                    {keywords.map((kw) => (
                        <option key={kw} value={kw}>
                            {kw}
                        </option>
                    ))}
                    <option value="__custom__">Tùy chỉnh (px)</option>
                </select>
                {isNumericMode && (
                    <div className="wb-number-input-wrap">
                        <input
                            type="number"
                            className="wb-style-input"
                            value={numericDisplay}
                            min={propDef.min}
                            max={propDef.max}
                            disabled={disabled}
                            aria-label={`${propDef.label} px`}
                            onChange={handleNumberChange}
                            onBlur={handleBlur}
                        />
                        {propDef.unit && <span className="wb-style-unit">{propDef.unit}</span>}
                    </div>
                )}
            </div>
            {error && <div className="wb-style-error">{error}</div>}
        </div>
    );
}

export function ColorStyleControl({ propDef, state, disabled, theme, allowTransparent = false, onCommit }) {
    const [editingValue, setEditingValue] = useState(null);
    const [error, setError] = useState("");
    const displayValue = editingValue ?? String(state.value ?? propDef.defaultValue);

    const swatches = useMemo(() => {
        const primary = theme?.primaryColor;
        if (typeof primary === "string" && validateStylePropertyValue("color", primary).valid) {
            return Array.from(new Set([primary.trim(), ...BASE_COLOR_SWATCHES]));
        }
        return BASE_COLOR_SWATCHES;
    }, [theme?.primaryColor]);

    const applyColor = (rawColor) => {
        const check = validateStylePropertyValue(propDef.key, rawColor);
        if (!check.valid) {
            setError(check.reason);
            return;
        }
        setError("");
        onCommit(propDef.key, check.normalized);
    };

    const handleTextChange = (e) => {
        const raw = e.target.value;
        setEditingValue(raw);
        applyColor(raw);
    };

    const handleBlur = () => {
        setEditingValue(null);
        setError("");
    };

    const pickerFallback = propDef.key === "backgroundColor" ? "#ffffff" : "#111827";

    return (
        <div className="wb-style-control">
            <div className="wb-color-field">
                <input
                    type="color"
                    className="wb-color-picker"
                    value={toPickerHex(displayValue, pickerFallback)}
                    disabled={disabled}
                    aria-label={`Chọn ${propDef.label}`}
                    onChange={(e) => {
                        setEditingValue(null);
                        applyColor(e.target.value);
                    }}
                />
                <input
                    type="text"
                    className="wb-style-input wb-color-text"
                    value={displayValue}
                    disabled={disabled}
                    placeholder="#111827 hoặc transparent"
                    aria-label={`Mã màu ${propDef.label}`}
                    onChange={handleTextChange}
                    onBlur={handleBlur}
                />
            </div>

            <div className="wb-color-swatches">
                {swatches.map((hex) => (
                    <button
                        key={hex}
                        type="button"
                        disabled={disabled}
                        className={`wb-color-swatch ${String(state.value).toLowerCase() === hex.toLowerCase() ? "is-active" : ""}`}
                        style={{ backgroundColor: hex }}
                        title={hex}
                        aria-label={`Màu ${hex}`}
                        onClick={() => {
                            setEditingValue(null);
                            applyColor(hex);
                        }}
                    />
                ))}
                {allowTransparent && (
                    <button
                        type="button"
                        disabled={disabled}
                        className={`wb-color-transparent-btn ${String(state.value).toLowerCase() === "transparent" ? "is-active" : ""}`}
                        onClick={() => {
                            setEditingValue(null);
                            applyColor("transparent");
                        }}
                    >
                        Trong suốt
                    </button>
                )}
            </div>
            {error && <div className="wb-style-error">{error}</div>}
        </div>
    );
}
