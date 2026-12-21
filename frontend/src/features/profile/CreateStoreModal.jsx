import { useState } from "react";
import { FiAlertCircle, FiLoader, FiPlus, FiX } from "react-icons/fi";
import { BUSINESS_TYPE_OPTIONS, DEFAULT_BUSINESS_TYPE } from "../../config/businessModules";
import { createProfile } from "../../services/profileService";
import { SLUG_REGEX, toSlugSuggestion } from "../../utils/validators";

const THEME_OPTIONS = [
    { value: "pink", label: "Pink", swatch: "#ec4899" },
    { value: "purple", label: "Purple", swatch: "#7c3aed" },
    { value: "blue", label: "Blue", swatch: "#2563eb" },
    { value: "green", label: "Green", swatch: "#059669" },
    { value: "orange", label: "Orange", swatch: "#ea580c" }
];

function CreateStoreModal({ isOpen, onClose, onCreated }) {
    const [shopName, setShopName] = useState("");
    const [slug, setSlug] = useState("");
    const [slugTouched, setSlugTouched] = useState(false);
    const [businessType, setBusinessType] = useState(DEFAULT_BUSINESS_TYPE);
    const [themeColor, setThemeColor] = useState("pink");
    const [phone, setPhone] = useState("");
    const [address, setAddress] = useState("");
    const [bio, setBio] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState("");
    const [fieldErrors, setFieldErrors] = useState({});

    if (!isOpen) {
        return null;
    }

    const handleShopNameChange = (value) => {
        setShopName(value);
        if (!slugTouched) {
            setSlug(toSlugSuggestion(value));
        }
        setFieldErrors((prev) => ({ ...prev, shopName: undefined, slug: undefined }));
        setErrorMsg("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;

        const errs = {};
        if (!shopName.trim()) {
            errs.shopName = "Tên cửa hàng là bắt buộc.";
        }
        const normalizedSlug = slug.trim().toLowerCase();
        if (!normalizedSlug) {
            errs.slug = "Slug là bắt buộc.";
        } else if (!SLUG_REGEX.test(normalizedSlug) || normalizedSlug.length > 100) {
            errs.slug = "Slug chỉ gồm chữ thường, số và dấu gạch ngang.";
        }

        if (Object.keys(errs).length > 0) {
            setFieldErrors(errs);
            return;
        }

        setIsSubmitting(true);
        setErrorMsg("");
        try {
            const res = await createProfile({
                shopName: shopName.trim(),
                slug: normalizedSlug,
                businessType,
                themeColor,
                phone: phone.trim(),
                address: address.trim(),
                bio: bio.trim()
            });
            const created = res?.data?.profile;
            if (created && typeof onCreated === "function") {
                await onCreated(created);
            }
            onClose();
        } catch (error) {
            const resData = error.response?.data;
            const message = resData?.message || "Không thể tạo cửa hàng mới.";
            if (resData?.field) {
                setFieldErrors((prev) => ({ ...prev, [resData.field]: message }));
            }
            setErrorMsg(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="pm-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pm-create-store-title">
            <div className="pm-modal">
                <div className="pm-modal__head">
                    <div>
                        <h3 id="pm-create-store-title">Tạo cửa hàng mới</h3>
                        <p>Mỗi cửa hàng có trang Bio, loại hình và dữ liệu kinh doanh độc lập.</p>
                    </div>
                    <button type="button" className="pm-modal__close" onClick={onClose} aria-label="Đóng">
                        <FiX />
                    </button>
                </div>

                {errorMsg && (
                    <div className="pm-alert pm-alert--error" role="alert">
                        <FiAlertCircle />
                        <span>{errorMsg}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="pm-modal__form" noValidate>
                    <div className="pm-field">
                        <label htmlFor="create-store-bt" className="pm-label">Loại hình kinh doanh *</label>
                        <select
                            id="create-store-bt"
                            className="pm-input pm-input-standalone"
                            value={businessType}
                            onChange={(e) => setBusinessType(e.target.value)}
                            disabled={isSubmitting}
                        >
                            {BUSINESS_TYPE_OPTIONS.map((opt) => (
                                <option key={opt.key} value={opt.key}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="pm-field">
                        <label htmlFor="create-store-name" className="pm-label">Tên cửa hàng *</label>
                        <input
                            id="create-store-name"
                            type="text"
                            className={`pm-input pm-input-standalone ${fieldErrors.shopName ? "is-error" : ""}`}
                            value={shopName}
                            onChange={(e) => handleShopNameChange(e.target.value)}
                            placeholder="VD: LongBio Bistro Quận 1"
                            disabled={isSubmitting}
                        />
                        {fieldErrors.shopName && <span className="pm-field-err">{fieldErrors.shopName}</span>}
                    </div>

                    <div className="pm-field">
                        <label htmlFor="create-store-slug" className="pm-label">Đường dẫn công khai (Slug) *</label>
                        <input
                            id="create-store-slug"
                            type="text"
                            className={`pm-input pm-input-standalone ${fieldErrors.slug ? "is-error" : ""}`}
                            value={slug}
                            onChange={(e) => {
                                setSlugTouched(true);
                                setSlug(e.target.value.toLowerCase());
                                setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                            }}
                            placeholder="vd: longbio-bistro-q1"
                            disabled={isSubmitting}
                        />
                        {fieldErrors.slug && <span className="pm-field-err">{fieldErrors.slug}</span>}
                    </div>

                    <div className="pm-two-cols">
                        <div className="pm-field">
                            <label htmlFor="create-store-phone" className="pm-label">Số điện thoại</label>
                            <input
                                id="create-store-phone"
                                type="text"
                                className="pm-input pm-input-standalone"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0901234567"
                                disabled={isSubmitting}
                            />
                        </div>
                        <div className="pm-field">
                            <label htmlFor="create-store-theme" className="pm-label">Màu chủ đề</label>
                            <select
                                id="create-store-theme"
                                className="pm-input pm-input-standalone"
                                value={themeColor}
                                onChange={(e) => setThemeColor(e.target.value)}
                                disabled={isSubmitting}
                            >
                                {THEME_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="pm-field">
                        <label htmlFor="create-store-address" className="pm-label">Địa chỉ</label>
                        <input
                            id="create-store-address"
                            type="text"
                            className="pm-input pm-input-standalone"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Số nhà, đường, quận/huyện..."
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="pm-field">
                        <label htmlFor="create-store-bio" className="pm-label">Giới thiệu ngắn</label>
                        <textarea
                            id="create-store-bio"
                            rows={2}
                            className="pm-input pm-input-standalone"
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            placeholder="Mô tả ngắn về cửa hàng..."
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="pm-modal__actions">
                        <button type="button" className="pm-btn pm-btn--secondary" onClick={onClose} disabled={isSubmitting}>
                            Hủy
                        </button>
                        <button type="submit" className="pm-btn pm-btn--primary" disabled={isSubmitting}>
                            {isSubmitting ? <FiLoader className="pm-spin" /> : <FiPlus />}
                            <span>{isSubmitting ? "Đang tạo..." : "Tạo cửa hàng"}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default CreateStoreModal;
