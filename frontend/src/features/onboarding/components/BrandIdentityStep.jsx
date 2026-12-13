import ProfilePreview from "./ProfilePreview";

const THEME_OPTIONS = [
    { value: "pink", label: "Pink", swatch: "#ec4899" },
    { value: "purple", label: "Purple", swatch: "#7c3aed" },
    { value: "blue", label: "Blue", swatch: "#2563eb" },
    { value: "green", label: "Green", swatch: "#059669" },
    { value: "orange", label: "Orange", swatch: "#ea580c" }
];

function BrandIdentityStep({
    formData,
    fieldErrors,
    onFieldChange,
    onThemeSelect,
    isSubmitting
}) {
    return (
        <div className="onboarding-step-fields">
            <div className="onboarding-field">
                <label htmlFor="onb-avatarUrl" className="onboarding-label">
                    Avatar URL <span className="optional-mark">(Optional)</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.avatarUrl ? "is-error" : ""}`}>
                    <input
                        id="onb-avatarUrl"
                        type="url"
                        className="onboarding-input"
                        placeholder="https://example.com/logo.png"
                        value={formData.avatarUrl}
                        onChange={onFieldChange("avatarUrl")}
                        disabled={isSubmitting}
                        maxLength={500}
                    />
                </div>
                {fieldErrors.avatarUrl && <p className="onboarding-error">{fieldErrors.avatarUrl}</p>}
            </div>

            <div className="onboarding-field">
                <span className="onboarding-label">Theme Color</span>
                <div className="theme-color-grid" role="radiogroup" aria-label="Theme color">
                    {THEME_OPTIONS.map((option) => {
                        const isSelected = formData.themeColor === option.value;
                        return (
                            <button
                                key={option.value}
                                type="button"
                                role="radio"
                                aria-checked={isSelected}
                                className={`theme-color-chip ${isSelected ? "is-selected" : ""}`}
                                onClick={() => onThemeSelect(option.value)}
                                disabled={isSubmitting}
                            >
                                <span
                                    className="theme-color-chip__dot"
                                    style={{ backgroundColor: option.swatch }}
                                />
                                <span>{option.label}</span>
                            </button>
                        );
                    })}
                </div>
            </div>

            <div className="onboarding-field">
                <span className="onboarding-label">Live Preview</span>
                <ProfilePreview
                    shopName={formData.shopName}
                    slug={formData.slug}
                    bio={formData.bio}
                    avatarUrl={formData.avatarUrl}
                    themeColor={formData.themeColor}
                />
            </div>
        </div>
    );
}

export default BrandIdentityStep;
