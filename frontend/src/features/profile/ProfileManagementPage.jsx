import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
    FiAlertCircle,
    FiCheckCircle,
    FiExternalLink,
    FiLoader,
    FiPlus
} from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import {
    BUSINESS_MODULES,
    BUSINESS_TYPE_OPTIONS,
    getBusinessTypeConfig,
    normalizeBusinessType,
    resolveProfileModules
} from "../../config/businessModules";
import { checkSlug, getProfileById, updateProfileById } from "../../services/profileService";
import { SLUG_REGEX, toSlugSuggestion } from "../../utils/validators";
import ProfilePreview from "../onboarding/components/ProfilePreview";
import CreateStoreModal from "./CreateStoreModal";
import "./ProfileManagement.css";

const PHONE_REGEX = /^[0-9+\-\s().]{7,20}$/;

const THEME_OPTIONS = [
    { value: "pink", label: "Pink", swatch: "#ec4899" },
    { value: "purple", label: "Purple", swatch: "#7c3aed" },
    { value: "blue", label: "Blue", swatch: "#2563eb" },
    { value: "green", label: "Green", swatch: "#059669" },
    { value: "orange", label: "Orange", swatch: "#ea580c" }
];

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

const mapProfileToForm = (profile) => {
    const businessType = normalizeBusinessType(profile?.businessType);
    return {
        shopName: profile?.shopName || "",
        slug: profile?.slug || "",
        businessType,
        enabledModules: resolveProfileModules({ ...profile, businessType }),
        bio: profile?.bio || "",
        address: profile?.address || "",
        phone: profile?.phone || "",
        zaloUrl: profile?.zaloUrl || "",
        facebookUrl: profile?.facebookUrl || "",
        avatarUrl: profile?.avatarUrl || "",
        themeColor: profile?.themeColor || "pink"
    };
};

function ProfileManagementPage() {
    const [searchParams, setSearchParams] = useSearchParams();
    const {
        profile: contextProfile,
        profiles,
        activeProfileId,
        switchProfile,
        refreshProfiles,
        setAuthSession
    } = useAuth();

    const [initialForm, setInitialForm] = useState(() => mapProfileToForm(contextProfile));
    const [formData, setFormData] = useState(() => mapProfileToForm(contextProfile));
    const [isLoadingProfile, setIsLoadingProfile] = useState(true);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const isCreateModalOpen = createModalOpen || searchParams.get("action") === "create";
    const [slugCheck, setSlugCheck] = useState({ slug: "", status: "idle" });
    const [fieldErrors, setFieldErrors] = useState({});
    const [generalError, setGeneralError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const fetchProfile = async () => {
            if (!activeProfileId) {
                if (isMounted) setIsLoadingProfile(false);
                return;
            }
            setIsLoadingProfile(true);
            try {
                const res = await getProfileById(activeProfileId);
                const freshProfile = res?.data?.profile;
                if (isMounted && freshProfile) {
                    const mapped = mapProfileToForm(freshProfile);
                    setInitialForm(mapped);
                    setFormData(mapped);
                    setAuthSession({ profile: freshProfile });
                }
            } catch (error) {
                if (!isMounted) {
                    return;
                }
                if (error.response?.status === 404) {
                    await refreshProfiles();
                    return;
                }
                setGeneralError(
                    error.response?.data?.message || "Không thể tải thông tin cửa hàng."
                );
            } finally {
                if (isMounted) {
                    setIsLoadingProfile(false);
                }
            }
        };

        fetchProfile();

        return () => {
            isMounted = false;
        };
    }, [activeProfileId, refreshProfiles, setAuthSession]);

    const normalizedSlug = formData.slug.trim().toLowerCase();
    const initialSlug = initialForm.slug.trim().toLowerCase();

    const slugStatus = !normalizedSlug
        ? "idle"
        : normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)
            ? "invalid"
            : normalizedSlug === initialSlug
                ? "available"
                : slugCheck.slug === normalizedSlug
                    ? slugCheck.status
                    : "checking";

    useEffect(() => {
        if (
            !normalizedSlug ||
            normalizedSlug === initialSlug ||
            normalizedSlug.length > 100 ||
            !SLUG_REGEX.test(normalizedSlug)
        ) {
            return undefined;
        }

        const controller = new AbortController();

        const timerId = window.setTimeout(async () => {
            try {
                const res = await checkSlug(normalizedSlug, controller.signal, activeProfileId);
                setSlugCheck({
                    slug: normalizedSlug,
                    status: res?.data?.available ? "available" : "taken"
                });
            } catch (error) {
                if (error.name === "CanceledError" || error.code === "ERR_CANCELED") {
                    return;
                }
                setSlugCheck({
                    slug: normalizedSlug,
                    status: error.response?.status === 400 ? "invalid" : "network_error"
                });
            }
        }, 450);

        return () => {
            window.clearTimeout(timerId);
            controller.abort();
        };
    }, [normalizedSlug, initialSlug, activeProfileId]);

    const isDirty = useMemo(() => {
        return JSON.stringify(formData) !== JSON.stringify(initialForm);
    }, [formData, initialForm]);

    useEffect(() => {
        if (!isDirty) {
            return undefined;
        }
        const handleBeforeUnload = (e) => {
            e.preventDefault();
            e.returnValue = "";
        };
        window.addEventListener("beforeunload", handleBeforeUnload);
        return () => window.removeEventListener("beforeunload", handleBeforeUnload);
    }, [isDirty]);

    const handleFieldChange = (field) => (e) => {
        const value = e.target.value;
        setFormData((prev) => ({ ...prev, [field]: value }));
        setFieldErrors((prev) => ({ ...prev, [field]: "" }));
        setGeneralError("");
        setSuccessMessage("");
    };

    const handleSlugChange = (e) => {
        const value = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
        setFormData((prev) => ({ ...prev, slug: value }));
        setFieldErrors((prev) => ({ ...prev, slug: "" }));
        setGeneralError("");
        setSuccessMessage("");
    };

    const handleSuggestSlug = () => {
        const suggested = toSlugSuggestion(formData.shopName);
        setFormData((prev) => ({ ...prev, slug: suggested }));
        setFieldErrors((prev) => ({ ...prev, slug: "" }));
        setGeneralError("");
        setSuccessMessage("");
    };

    const validateForm = () => {
        const errors = {};
        const trimmedShop = formData.shopName.trim();
        const phone = formData.phone.trim();
        const zalo = formData.zaloUrl.trim();
        const facebook = formData.facebookUrl.trim();
        const avatar = formData.avatarUrl.trim();

        if (!trimmedShop) {
            errors.shopName = "Tên tiệm là bắt buộc.";
        } else if (trimmedShop.length > 200) {
            errors.shopName = "Tên tiệm không được vượt quá 200 ký tự.";
        }

        if (!normalizedSlug) {
            errors.slug = "Liên kết tùy chỉnh (slug) là bắt buộc.";
        } else if (normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
            errors.slug = "Slug chỉ được chứa chữ thường, số và dấu gạch ngang.";
        } else if (slugStatus === "taken") {
            errors.slug = "Liên kết tùy chỉnh (slug) đã được sử dụng.";
        } else if (slugStatus === "checking") {
            errors.slug = "Đang kiểm tra tính khả dụng của slug, vui lòng đợi.";
        }

        if (formData.bio.trim().length > 1000) {
            errors.bio = "Giới thiệu không được vượt quá 1000 ký tự.";
        }

        if (formData.address.trim().length > 500) {
            errors.address = "Địa chỉ không được vượt quá 500 ký tự.";
        }

        if (phone && !PHONE_REGEX.test(phone)) {
            errors.phone = "Số điện thoại không hợp lệ (7–20 ký tự số).";
        }

        if (zalo && (!isValidHttpUrl(zalo) || zalo.length > 500)) {
            errors.zaloUrl = "Zalo URL phải bắt đầu bằng http:// hoặc https://.";
        }

        if (facebook && (!isValidHttpUrl(facebook) || facebook.length > 500)) {
            errors.facebookUrl = "Facebook URL phải bắt đầu bằng http:// hoặc https://.";
        }

        if (avatar && (!isValidHttpUrl(avatar) || avatar.length > 500)) {
            errors.avatarUrl = "Avatar URL phải bắt đầu bằng http:// hoặc https://.";
        }

        return errors;
    };

    const handleCancel = () => {
        setFormData(initialForm);
        setFieldErrors({});
        setGeneralError("");
        setSuccessMessage("");
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (isSaving) {
            return;
        }

        setGeneralError("");
        setSuccessMessage("");

        const errors = validateForm();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setIsSaving(true);
        try {
            const payload = {
                shopName: formData.shopName.trim(),
                slug: normalizedSlug,
                businessType: formData.businessType,
                enabledModules: formData.enabledModules,
                bio: formData.bio.trim(),
                address: formData.address.trim(),
                phone: formData.phone.trim(),
                zaloUrl: formData.zaloUrl.trim(),
                facebookUrl: formData.facebookUrl.trim(),
                avatarUrl: formData.avatarUrl.trim(),
                themeColor: formData.themeColor
            };

            const res = await updateProfileById(activeProfileId, payload);
            const updatedProfile = res?.data?.profile;

            if (updatedProfile) {
                const mapped = mapProfileToForm(updatedProfile);
                setInitialForm(mapped);
                setFormData(mapped);
                await refreshProfiles({ preferredProfileId: updatedProfile.id });
            }

            setSuccessMessage(res?.message || "Cập nhật thông tin cửa hàng thành công.");
        } catch (error) {
            const resData = error.response?.data;
            const message = resData?.message || "Không thể lưu thay đổi. Vui lòng thử lại.";
            const field = resData?.field;

            if (field) {
                setFieldErrors((prev) => ({ ...prev, [field]: message }));
            }
            setGeneralError(message);
        } finally {
            setIsSaving(false);
        }
    };

    const renderSlugStatus = () => {
        switch (slugStatus) {
            case "checking":
                return (
                    <span className="pm-slug-status pm-slug-status--checking">
                        <FiLoader className="pm-spin" /> Đang kiểm tra...
                    </span>
                );
            case "available":
                return (
                    <span className="pm-slug-status pm-slug-status--ok">
                        <FiCheckCircle /> Slug khả dụng.
                    </span>
                );
            case "taken":
                return (
                    <span className="pm-slug-status pm-slug-status--err">
                        <FiAlertCircle /> Slug đã được sử dụng.
                    </span>
                );
            case "invalid":
                return (
                    <span className="pm-slug-status pm-slug-status--err">
                        <FiAlertCircle /> Slug không hợp lệ.
                    </span>
                );
            case "network_error":
                return (
                    <span className="pm-slug-status pm-slug-status--err">
                        <FiAlertCircle /> Lỗi kết nối.
                    </span>
                );
            default:
                return null;
        }
    };

    return (
        <div className="pm-page">
            <div className="pm-shell">
                <div className="pm-header pm-header--row">
                    <div>
                        <h2 className="pm-title">Quản lý cửa hàng</h2>
                        <p className="pm-subtitle">
                            Quản lý danh sách cửa hàng và cập nhật thông tin trang đặt lịch LongBio của bạn.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="pm-btn pm-btn--primary"
                        onClick={() => setCreateModalOpen(true)}
                    >
                        <FiPlus />
                        <span>Tạo cửa hàng mới</span>
                    </button>
                </div>

                {profiles.length > 0 && (
                    <section className="pm-stores-panel" aria-label="Danh sách cửa hàng">
                        <div className="pm-stores-grid">
                            {profiles.map((store) => {
                                const isActive = store.id === activeProfileId;
                                const btCfg = getBusinessTypeConfig(normalizeBusinessType(store.businessType));
                                return (
                                    <div
                                        key={store.id}
                                        className={`pm-store-card ${isActive ? "is-active" : ""}`}
                                    >
                                        <div className="pm-store-card__top">
                                            <div>
                                                <div className="pm-store-card__name">{store.shopName}</div>
                                                <div className="pm-store-card__slug">/{store.slug}</div>
                                            </div>
                                            <span className="pm-store-card__badge">{btCfg.label}</span>
                                        </div>
                                        <div className="pm-store-card__actions">
                                            {isActive ? (
                                                <span className="pm-store-card__active-tag">Đang chọn</span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="pm-btn pm-btn--secondary pm-btn--sm"
                                                    onClick={() => switchProfile(store.id)}
                                                >
                                                    Chuyển sang cửa hàng này
                                                </button>
                                            )}
                                            <a
                                                href={`/public/${encodeURIComponent(store.slug)}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="pm-store-card__link"
                                            >
                                                <span>Xem Bio</span>
                                                <FiExternalLink />
                                            </a>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                )}

                <CreateStoreModal
                    isOpen={isCreateModalOpen}
                    onClose={() => {
                        setCreateModalOpen(false);
                        if (searchParams.get("action") === "create") {
                            setSearchParams({}, { replace: true });
                        }
                    }}
                    onCreated={async (created) => {
                        await refreshProfiles({ preferredProfileId: created.id });
                        setSuccessMessage(`Đã tạo cửa hàng "${created.shopName}" thành công.`);
                    }}
                />

                {generalError && (
                    <div className="pm-alert pm-alert--error" role="alert">
                        <FiAlertCircle />
                        <span>{generalError}</span>
                    </div>
                )}

                {successMessage && (
                    <div className="pm-alert pm-alert--success" role="status">
                        <FiCheckCircle />
                        <span>{successMessage}</span>
                    </div>
                )}

                <div className="pm-grid">
                    <form className="pm-form-card" onSubmit={handleSubmit} noValidate>
                        {isLoadingProfile ? (
                            <p className="pm-loading-text">Đang tải thông tin cửa hàng...</p>
                        ) : (
                            <>
                                {/* Group 1: Business Information */}
                                <section className="pm-section">
                                    <h2 className="pm-section__title">1. Business Information</h2>

                                    <div className="pm-field">
                                        <label htmlFor="pm-businessType" className="pm-label">
                                            Loại hình kinh doanh <span className="pm-required">*</span>
                                        </label>
                                        <div className={`pm-input-box ${fieldErrors.businessType ? "is-error" : ""}`}>
                                            <select
                                                id="pm-businessType"
                                                className="pm-input"
                                                value={formData.businessType}
                                                onChange={(e) => {
                                                    const nextType = e.target.value;
                                                    const cfg = getBusinessTypeConfig(nextType);
                                                    setFormData((prev) => ({
                                                        ...prev,
                                                        businessType: cfg.key,
                                                        enabledModules: [...cfg.defaultModules]
                                                    }));
                                                    setFieldErrors((prev) => ({
                                                        ...prev,
                                                        businessType: undefined,
                                                        enabledModules: undefined
                                                    }));
                                                    setSuccessMessage("");
                                                }}
                                                disabled={isSaving}
                                            >
                                                {BUSINESS_TYPE_OPTIONS.map((opt) => (
                                                    <option key={opt.key} value={opt.key}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <p className="pm-helper-text">
                                            {getBusinessTypeConfig(formData.businessType).description}
                                        </p>
                                        {fieldErrors.businessType && (
                                            <p className="pm-error">{fieldErrors.businessType}</p>
                                        )}
                                    </div>

                                    <div className="pm-field">
                                        <span className="pm-label">Module chức năng đang bật</span>
                                        <div className="pm-module-list">
                                            {getBusinessTypeConfig(formData.businessType).supportedModules.map((modKey) => {
                                                const mod = BUSINESS_MODULES[modKey];
                                                const checked = formData.enabledModules.includes(modKey);
                                                return (
                                                    <label key={modKey} className="pm-module-item">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            disabled={isSaving}
                                                            onChange={(e) => {
                                                                const isOn = e.target.checked;
                                                                setFormData((prev) => ({
                                                                    ...prev,
                                                                    enabledModules: isOn
                                                                        ? [...new Set([...prev.enabledModules, modKey])]
                                                                        : prev.enabledModules.filter((k) => k !== modKey)
                                                                }));
                                                                setSuccessMessage("");
                                                            }}
                                                        />
                                                        <span>
                                                            <strong>{mod.label}</strong>
                                                            {!mod.implemented && " (Sắp có)"}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                        {fieldErrors.enabledModules && (
                                            <p className="pm-error">{fieldErrors.enabledModules}</p>
                                        )}
                                    </div>

                                    <div className="pm-field">
                                        <label htmlFor="pm-shopName" className="pm-label">
                                            Shop Name <span className="pm-required">*</span>
                                        </label>
                                        <div className={`pm-input-box ${fieldErrors.shopName ? "is-error" : ""}`}>
                                            <input
                                                id="pm-shopName"
                                                type="text"
                                                className="pm-input"
                                                value={formData.shopName}
                                                onChange={handleFieldChange("shopName")}
                                                disabled={isSaving}
                                                maxLength={200}
                                            />
                                        </div>
                                        {fieldErrors.shopName && <p className="pm-error">{fieldErrors.shopName}</p>}
                                    </div>

                                    <div className="pm-field">
                                        <div className="pm-label-row">
                                            <label htmlFor="pm-slug" className="pm-label">
                                                Slug <span className="pm-required">*</span>
                                            </label>
                                            <button
                                                type="button"
                                                className="pm-suggest-btn"
                                                onClick={handleSuggestSlug}
                                                disabled={isSaving || !formData.shopName.trim()}
                                            >
                                                Gợi ý từ tên tiệm
                                            </button>
                                        </div>
                                        <div className={`pm-input-box ${fieldErrors.slug ? "is-error" : ""}`}>
                                            <span className="pm-slug-prefix">longbio.vn/</span>
                                            <input
                                                id="pm-slug"
                                                type="text"
                                                className="pm-input"
                                                value={formData.slug}
                                                onChange={handleSlugChange}
                                                disabled={isSaving}
                                                maxLength={100}
                                                autoCapitalize="none"
                                                autoCorrect="off"
                                                spellCheck={false}
                                            />
                                        </div>
                                        <div className="pm-slug-meta">
                                            <span className="pm-url-preview">
                                                URL: <strong>longbio.vn/{formData.slug || "your-shop"}</strong>
                                            </span>
                                            {renderSlugStatus()}
                                        </div>
                                        {fieldErrors.slug && <p className="pm-error">{fieldErrors.slug}</p>}
                                    </div>

                                    <div className="pm-field">
                                        <label htmlFor="pm-bio" className="pm-label">Bio</label>
                                        <div className={`pm-textarea-box ${fieldErrors.bio ? "is-error" : ""}`}>
                                            <textarea
                                                id="pm-bio"
                                                className="pm-textarea"
                                                rows={3}
                                                value={formData.bio}
                                                onChange={handleFieldChange("bio")}
                                                disabled={isSaving}
                                                maxLength={1000}
                                            />
                                        </div>
                                        {fieldErrors.bio && <p className="pm-error">{fieldErrors.bio}</p>}
                                    </div>
                                </section>

                                {/* Group 2: Contact Information */}
                                <section className="pm-section">
                                    <h2 className="pm-section__title">2. Contact Information</h2>

                                    <div className="pm-two-cols">
                                        <div className="pm-field">
                                            <label htmlFor="pm-address" className="pm-label">Address</label>
                                            <div className={`pm-input-box ${fieldErrors.address ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-address"
                                                    type="text"
                                                    className="pm-input"
                                                    value={formData.address}
                                                    onChange={handleFieldChange("address")}
                                                    disabled={isSaving}
                                                    maxLength={500}
                                                />
                                            </div>
                                            {fieldErrors.address && <p className="pm-error">{fieldErrors.address}</p>}
                                        </div>

                                        <div className="pm-field">
                                            <label htmlFor="pm-phone" className="pm-label">Phone</label>
                                            <div className={`pm-input-box ${fieldErrors.phone ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-phone"
                                                    type="tel"
                                                    className="pm-input"
                                                    value={formData.phone}
                                                    onChange={handleFieldChange("phone")}
                                                    disabled={isSaving}
                                                    maxLength={20}
                                                />
                                            </div>
                                            {fieldErrors.phone && <p className="pm-error">{fieldErrors.phone}</p>}
                                        </div>
                                    </div>

                                    <div className="pm-two-cols">
                                        <div className="pm-field">
                                            <label htmlFor="pm-zalo" className="pm-label">Zalo URL</label>
                                            <div className={`pm-input-box ${fieldErrors.zaloUrl ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-zalo"
                                                    type="url"
                                                    className="pm-input"
                                                    placeholder="https://zalo.me/..."
                                                    value={formData.zaloUrl}
                                                    onChange={handleFieldChange("zaloUrl")}
                                                    disabled={isSaving}
                                                    maxLength={500}
                                                />
                                            </div>
                                            {fieldErrors.zaloUrl && <p className="pm-error">{fieldErrors.zaloUrl}</p>}
                                        </div>

                                        <div className="pm-field">
                                            <label htmlFor="pm-facebook" className="pm-label">Facebook URL</label>
                                            <div className={`pm-input-box ${fieldErrors.facebookUrl ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-facebook"
                                                    type="url"
                                                    className="pm-input"
                                                    placeholder="https://facebook.com/..."
                                                    value={formData.facebookUrl}
                                                    onChange={handleFieldChange("facebookUrl")}
                                                    disabled={isSaving}
                                                    maxLength={500}
                                                />
                                            </div>
                                            {fieldErrors.facebookUrl && <p className="pm-error">{fieldErrors.facebookUrl}</p>}
                                        </div>
                                    </div>
                                </section>

                                {/* Group 3: Brand Identity */}
                                <section className="pm-section">
                                    <h2 className="pm-section__title">3. Brand Identity</h2>

                                    <div className="pm-field">
                                        <label htmlFor="pm-avatarUrl" className="pm-label">Avatar URL</label>
                                        <div className={`pm-input-box ${fieldErrors.avatarUrl ? "is-error" : ""}`}>
                                            <input
                                                id="pm-avatarUrl"
                                                type="url"
                                                className="pm-input"
                                                placeholder="https://example.com/logo.png"
                                                value={formData.avatarUrl}
                                                onChange={handleFieldChange("avatarUrl")}
                                                disabled={isSaving}
                                                maxLength={500}
                                            />
                                        </div>
                                        {fieldErrors.avatarUrl && <p className="pm-error">{fieldErrors.avatarUrl}</p>}
                                    </div>

                                    <div className="pm-field">
                                        <span className="pm-label">Theme Color</span>
                                        <div className="pm-theme-grid" role="radiogroup" aria-label="Theme color">
                                            {THEME_OPTIONS.map((option) => {
                                                const isSelected = formData.themeColor === option.value;
                                                return (
                                                    <button
                                                        key={option.value}
                                                        type="button"
                                                        role="radio"
                                                        aria-checked={isSelected}
                                                        className={`pm-theme-chip ${isSelected ? "is-selected" : ""}`}
                                                        onClick={() => {
                                                            setFormData((prev) => ({
                                                                ...prev,
                                                                themeColor: option.value
                                                            }));
                                                            setFieldErrors((prev) => ({ ...prev, themeColor: "" }));
                                                            setGeneralError("");
                                                            setSuccessMessage("");
                                                        }}
                                                        disabled={isSaving}
                                                    >
                                                        <span
                                                            className="pm-theme-chip__dot"
                                                            style={{ backgroundColor: option.swatch }}
                                                        />
                                                        <span>{option.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                        {fieldErrors.themeColor && <p className="pm-error">{fieldErrors.themeColor}</p>}
                                    </div>
                                </section>

                                <div className="pm-actions">
                                    <button
                                        type="button"
                                        className="pm-btn pm-btn--secondary"
                                        onClick={handleCancel}
                                        disabled={isSaving || !isDirty}
                                    >
                                        Hủy thay đổi
                                    </button>
                                    <button
                                        type="submit"
                                        className="pm-btn pm-btn--primary"
                                        disabled={isSaving || !isDirty}
                                    >
                                        {isSaving ? "Đang lưu..." : "Lưu thay đổi"}
                                    </button>
                                </div>
                            </>
                        )}
                    </form>

                    <aside className="pm-preview-col" aria-label="Live Bio Page Preview">
                        <div className="pm-preview-card-wrap">
                            <h2 className="pm-preview-heading">Live Preview</h2>
                            <ProfilePreview
                                shopName={formData.shopName}
                                slug={formData.slug}
                                bio={formData.bio}
                                avatarUrl={formData.avatarUrl}
                                themeColor={formData.themeColor}
                                address={formData.address}
                                phone={formData.phone}
                            />
                        </div>
                    </aside>
                </div>
            </div>
        </div>
    );
}

export default ProfileManagementPage;
