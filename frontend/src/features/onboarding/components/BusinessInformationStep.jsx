import { FiCheckCircle, FiAlertCircle, FiLoader } from "react-icons/fi";
import { BUSINESS_TYPE_OPTIONS } from "../../../config/businessModules";

function BusinessInformationStep({
    formData,
    fieldErrors,
    slugStatus,
    onShopNameChange,
    onSlugChange,
    onFieldChange,
    isSubmitting
}) {
    const renderSlugStatus = () => {
        switch (slugStatus) {
            case "checking":
                return (
                    <span className="slug-status slug-status--checking">
                        <FiLoader className="spin-icon" /> Checking...
                    </span>
                );
            case "available":
                return (
                    <span className="slug-status slug-status--available">
                        <FiCheckCircle /> Slug available.
                    </span>
                );
            case "taken":
                return (
                    <span className="slug-status slug-status--error">
                        <FiAlertCircle /> Slug already taken.
                    </span>
                );
            case "invalid":
                return (
                    <span className="slug-status slug-status--error">
                        <FiAlertCircle /> Invalid slug.
                    </span>
                );
            case "network_error":
                return (
                    <span className="slug-status slug-status--error">
                        <FiAlertCircle /> Network error.
                    </span>
                );
            default:
                return null;
        }
    };

    return (
        <div className="onboarding-step-fields">
            <div className="onboarding-field">
                <label htmlFor="onb-shopName" className="onboarding-label">
                    Shop Name <span className="required-mark">*</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.shopName ? "is-error" : ""}`}>
                    <input
                        id="onb-shopName"
                        type="text"
                        className="onboarding-input"
                        placeholder="e.g. Lan Nail & Spa"
                        value={formData.shopName}
                        onChange={onShopNameChange}
                        disabled={isSubmitting}
                        maxLength={200}
                    />
                </div>
                {fieldErrors.shopName && <p className="onboarding-error">{fieldErrors.shopName}</p>}
            </div>

            <div className="onboarding-field">
                <label htmlFor="onb-slug" className="onboarding-label">
                    Slug <span className="required-mark">*</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.slug ? "is-error" : ""}`}>
                    <span className="onboarding-slug-prefix">longbio.vn/</span>
                    <input
                        id="onb-slug"
                        type="text"
                        className="onboarding-input"
                        placeholder="lan-nail-spa"
                        value={formData.slug}
                        onChange={onSlugChange}
                        disabled={isSubmitting}
                        maxLength={100}
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                    />
                </div>

                <div className="onboarding-slug-meta">
                    <span className="onboarding-url-preview">
                        Preview: <strong>longbio.vn/{formData.slug || "your-shop"}</strong>
                    </span>
                    {renderSlugStatus()}
                </div>

                {fieldErrors.slug && <p className="onboarding-error">{fieldErrors.slug}</p>}
            </div>

            <div className="onboarding-field">
                <label htmlFor="onb-businessType" className="onboarding-label">
                    Loại hình kinh doanh <span className="required-mark">*</span>
                </label>
                <div className={`onboarding-input-box ${fieldErrors.businessType ? "is-error" : ""}`}>
                    <select
                        id="onb-businessType"
                        className="onboarding-input"
                        value={formData.businessType || "spa_salon"}
                        onChange={onFieldChange("businessType")}
                        disabled={isSubmitting}
                    >
                        {BUSINESS_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.key} value={opt.key}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                </div>
                {fieldErrors.businessType && (
                    <p className="onboarding-error">{fieldErrors.businessType}</p>
                )}
            </div>

            <div className="onboarding-field">
                <label htmlFor="onb-bio" className="onboarding-label">
                    Bio <span className="optional-mark">(Optional)</span>
                </label>
                <div className={`onboarding-textarea-box ${fieldErrors.bio ? "is-error" : ""}`}>
                    <textarea
                        id="onb-bio"
                        className="onboarding-textarea"
                        placeholder="Describe your salon, specialties, or opening hours..."
                        value={formData.bio}
                        onChange={onFieldChange("bio")}
                        disabled={isSubmitting}
                        rows={3}
                        maxLength={1000}
                    />
                </div>
                {fieldErrors.bio && <p className="onboarding-error">{fieldErrors.bio}</p>}
            </div>
        </div>
    );
}

export default BusinessInformationStep;
