import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    FiAlertCircle,
    FiCheckCircle,
    FiExternalLink,
    FiImage,
    FiLoader,
    FiPlus,
    FiTrash2
} from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import {
    BUSINESS_MODULES,
    BUSINESS_TYPE_OPTIONS,
    getBusinessTypeConfig,
    normalizeBusinessType,
    resolveProfileModules
} from "../../config/businessModules";
import { listGalleryItems, resolveMediaUrl } from "../../services/galleryService";
import { checkSlug, getProfileById, updateProfileById } from "../../services/profileService";
import { SLUG_REGEX, toSlugSuggestion } from "../../utils/validators";
import ProfilePreview from "../onboarding/components/ProfilePreview";
import AssetLibraryModal from "../website/builder/AssetLibraryModal";
import CreateStoreModal from "./CreateStoreModal";
import "./ProfileManagement.css";

const PHONE_REGEX = /^[0-9+\-\s().]{7,20}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PUBLIC_ASSET_URL_REGEX = /^\/api\/public\/assets\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

const isValidProfileImageUrl = (value) => {
    if (!value) return true;
    return PUBLIC_ASSET_URL_REGEX.test(value) || isValidHttpUrl(value);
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
        publicEmail: profile?.publicEmail || "",
        zaloUrl: profile?.zaloUrl || "",
        facebookUrl: profile?.facebookUrl || "",
        instagramUrl: profile?.instagramUrl || "",
        tiktokUrl: profile?.tiktokUrl || "",
        websiteUrl: profile?.websiteUrl || "",
        avatarUrl: profile?.avatarUrl || "",
        coverImageUrl: profile?.coverImageUrl || "",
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
    const [assetPickerTarget, setAssetPickerTarget] = useState(null); // "avatar" | "cover" | null
    const [localAssetPreviews, setLocalAssetPreviews] = useState({});
    const [galleryItems, setGalleryItems] = useState([]);
    const fetchSeqRef = useRef(0);

    useEffect(() => {
        let isMounted = true;
        const seq = ++fetchSeqRef.current;

        const fetchProfile = async () => {
            if (!activeProfileId) {
                if (isMounted) {
                    setGalleryItems([]);
                    setIsLoadingProfile(false);
                }
                return;
            }
            setIsLoadingProfile(true);
            setFieldErrors({});
            setGeneralError("");
            setSuccessMessage("");
            setLocalAssetPreviews({});
            try {
                const [res, galRes] = await Promise.all([
                    getProfileById(activeProfileId),
                    listGalleryItems().catch(() => ({ items: [] }))
                ]);
                if (!isMounted || seq !== fetchSeqRef.current) {
                    return;
                }
                const freshProfile = res?.data?.profile;
                if (freshProfile) {
                    const mapped = mapProfileToForm(freshProfile);
                    setInitialForm(mapped);
                    setFormData(mapped);
                    setAuthSession({ profile: freshProfile });
                }
                setGalleryItems(Array.isArray(galRes?.items) ? galRes.items : []);
            } catch (error) {
                if (!isMounted || seq !== fetchSeqRef.current) {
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
        const publicEmail = formData.publicEmail.trim();
        const zalo = formData.zaloUrl.trim();
        const facebook = formData.facebookUrl.trim();
        const instagram = formData.instagramUrl.trim();
        const tiktok = formData.tiktokUrl.trim();
        const website = formData.websiteUrl.trim();
        const avatar = formData.avatarUrl.trim();
        const cover = formData.coverImageUrl.trim();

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

        if (publicEmail && (!EMAIL_REGEX.test(publicEmail) || publicEmail.length > 255)) {
            errors.publicEmail = "Email công khai không hợp lệ.";
        }

        if (zalo && (!isValidHttpUrl(zalo) || zalo.length > 500)) {
            errors.zaloUrl = "Zalo URL phải bắt đầu bằng http:// hoặc https://.";
        }

        if (facebook && (!isValidHttpUrl(facebook) || facebook.length > 500)) {
            errors.facebookUrl = "Facebook URL phải bắt đầu bằng http:// hoặc https://.";
        }

        if (instagram && (!isValidHttpUrl(instagram) || instagram.length > 500)) {
            errors.instagramUrl = "Instagram URL phải bắt đầu bằng http:// hoặc https://.";
        }

        if (tiktok && (!isValidHttpUrl(tiktok) || tiktok.length > 500)) {
            errors.tiktokUrl = "TikTok URL phải bắt đầu bằng http:// hoặc https://.";
        }

        if (website && (!isValidHttpUrl(website) || website.length > 500)) {
            errors.websiteUrl = "Website URL phải bắt đầu bằng http:// hoặc https://.";
        }

        if (avatar && (!isValidProfileImageUrl(avatar) || avatar.length > 500)) {
            errors.avatarUrl = "Avatar URL không hợp lệ.";
        }

        if (cover && (!isValidProfileImageUrl(cover) || cover.length > 500)) {
            errors.coverImageUrl = "Cover Image URL không hợp lệ.";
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
                publicEmail: formData.publicEmail.trim(),
                zaloUrl: formData.zaloUrl.trim(),
                facebookUrl: formData.facebookUrl.trim(),
                instagramUrl: formData.instagramUrl.trim(),
                tiktokUrl: formData.tiktokUrl.trim(),
                websiteUrl: formData.websiteUrl.trim(),
                avatarUrl: formData.avatarUrl.trim(),
                coverImageUrl: formData.coverImageUrl.trim(),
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
                                    <h2 className="pm-section__title">2. Thông tin liên hệ</h2>

                                    <div className="pm-two-cols">
                                        <div className="pm-field">
                                            <label htmlFor="pm-phone" className="pm-label">
                                                Số điện thoại
                                                {!formData.phone.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </label>
                                            <div className={`pm-input-box ${fieldErrors.phone ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-phone"
                                                    type="tel"
                                                    className="pm-input"
                                                    placeholder="VD: 0901 234 567"
                                                    value={formData.phone}
                                                    onChange={handleFieldChange("phone")}
                                                    disabled={isSaving}
                                                    maxLength={20}
                                                />
                                            </div>
                                            {fieldErrors.phone && <p className="pm-error">{fieldErrors.phone}</p>}
                                        </div>

                                        <div className="pm-field">
                                            <label htmlFor="pm-publicEmail" className="pm-label">
                                                Email công khai
                                                {!formData.publicEmail.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </label>
                                            <div className={`pm-input-box ${fieldErrors.publicEmail ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-publicEmail"
                                                    type="email"
                                                    className="pm-input"
                                                    placeholder="contact@yourbrand.vn"
                                                    value={formData.publicEmail}
                                                    onChange={handleFieldChange("publicEmail")}
                                                    disabled={isSaving}
                                                    maxLength={255}
                                                />
                                            </div>
                                            {fieldErrors.publicEmail && <p className="pm-error">{fieldErrors.publicEmail}</p>}
                                        </div>
                                    </div>

                                    <div className="pm-field">
                                        <label htmlFor="pm-address" className="pm-label">
                                            Địa chỉ
                                            {!formData.address.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                        </label>
                                        <div className={`pm-input-box ${fieldErrors.address ? "is-error" : ""}`}>
                                            <input
                                                id="pm-address"
                                                type="text"
                                                className="pm-input"
                                                placeholder="Số nhà, đường, quận/huyện, thành phố"
                                                value={formData.address}
                                                onChange={handleFieldChange("address")}
                                                disabled={isSaving}
                                                maxLength={500}
                                            />
                                        </div>
                                        {fieldErrors.address && <p className="pm-error">{fieldErrors.address}</p>}
                                    </div>
                                </section>

                                {/* Group 3: Social Links */}
                                <section className="pm-section">
                                    <h2 className="pm-section__title">3. Liên kết mạng xã hội &amp; Website</h2>

                                    <div className="pm-two-cols">
                                        <div className="pm-field">
                                            <label htmlFor="pm-zalo" className="pm-label">
                                                Zalo URL
                                                {!formData.zaloUrl.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </label>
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
                                            <label htmlFor="pm-facebook" className="pm-label">
                                                Facebook URL
                                                {!formData.facebookUrl.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </label>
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

                                    <div className="pm-two-cols">
                                        <div className="pm-field">
                                            <label htmlFor="pm-instagram" className="pm-label">
                                                Instagram URL
                                                {!formData.instagramUrl.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </label>
                                            <div className={`pm-input-box ${fieldErrors.instagramUrl ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-instagram"
                                                    type="url"
                                                    className="pm-input"
                                                    placeholder="https://instagram.com/..."
                                                    value={formData.instagramUrl}
                                                    onChange={handleFieldChange("instagramUrl")}
                                                    disabled={isSaving}
                                                    maxLength={500}
                                                />
                                            </div>
                                            {fieldErrors.instagramUrl && <p className="pm-error">{fieldErrors.instagramUrl}</p>}
                                        </div>

                                        <div className="pm-field">
                                            <label htmlFor="pm-tiktok" className="pm-label">
                                                TikTok URL
                                                {!formData.tiktokUrl.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </label>
                                            <div className={`pm-input-box ${fieldErrors.tiktokUrl ? "is-error" : ""}`}>
                                                <input
                                                    id="pm-tiktok"
                                                    type="url"
                                                    className="pm-input"
                                                    placeholder="https://tiktok.com/@..."
                                                    value={formData.tiktokUrl}
                                                    onChange={handleFieldChange("tiktokUrl")}
                                                    disabled={isSaving}
                                                    maxLength={500}
                                                />
                                            </div>
                                            {fieldErrors.tiktokUrl && <p className="pm-error">{fieldErrors.tiktokUrl}</p>}
                                        </div>
                                    </div>

                                    <div className="pm-field">
                                        <label htmlFor="pm-website" className="pm-label">
                                            Website cá nhân / cửa hàng
                                            {!formData.websiteUrl.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                        </label>
                                        <div className={`pm-input-box ${fieldErrors.websiteUrl ? "is-error" : ""}`}>
                                            <input
                                                id="pm-website"
                                                type="url"
                                                className="pm-input"
                                                placeholder="https://yourwebsite.vn"
                                                value={formData.websiteUrl}
                                                onChange={handleFieldChange("websiteUrl")}
                                                disabled={isSaving}
                                                maxLength={500}
                                            />
                                        </div>
                                        {fieldErrors.websiteUrl && <p className="pm-error">{fieldErrors.websiteUrl}</p>}
                                    </div>
                                </section>

                                {/* Group 4: Brand Identity & Media */}
                                <section className="pm-section">
                                    <div className="pm-section__head-row">
                                        <h2 className="pm-section__title">4. Hình ảnh &amp; Nhận diện thương hiệu</h2>
                                        <Link to="/dashboard/gallery" className="pm-gallery-jump-link">
                                            <FiImage size={14} />
                                            <span>Quản lý Thư viện ảnh ({galleryItems.length})</span>
                                        </Link>
                                    </div>

                                    <div className="pm-media-grid">
                                        <div className="pm-media-card">
                                            <div className="pm-media-card__label">
                                                Ảnh đại diện (Avatar)
                                                {!formData.avatarUrl.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </div>
                                            <div className="pm-media-card__avatar-row">
                                                <div className="pm-avatar-thumb">
                                                    {formData.avatarUrl.trim() ? (
                                                        <img
                                                            src={
                                                                localAssetPreviews[formData.avatarUrl.trim()] ||
                                                                resolveMediaUrl(formData.avatarUrl.trim())
                                                            }
                                                            alt="Avatar cửa hàng"
                                                        />
                                                    ) : (
                                                        <span>
                                                            {(formData.shopName.trim() || "L").charAt(0).toUpperCase()}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="pm-media-card__actions">
                                                    <button
                                                        type="button"
                                                        className="pm-btn pm-btn--secondary pm-btn--sm"
                                                        onClick={() => setAssetPickerTarget("avatar")}
                                                        disabled={isSaving}
                                                    >
                                                        <FiImage />
                                                        <span>{formData.avatarUrl.trim() ? "Đổi Avatar" : "Chọn từ thư viện"}</span>
                                                    </button>
                                                    {formData.avatarUrl.trim() && (
                                                        <button
                                                            type="button"
                                                            className="pm-btn pm-btn--ghost-danger pm-btn--sm"
                                                            onClick={() => {
                                                                setFormData((prev) => ({ ...prev, avatarUrl: "" }));
                                                                setFieldErrors((prev) => ({ ...prev, avatarUrl: "" }));
                                                                setSuccessMessage("");
                                                            }}
                                                            disabled={isSaving}
                                                        >
                                                            <FiTrash2 />
                                                            <span>Gỡ ảnh</span>
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                            {fieldErrors.avatarUrl && <p className="pm-error">{fieldErrors.avatarUrl}</p>}
                                        </div>

                                        <div className="pm-media-card">
                                            <div className="pm-media-card__label">
                                                Ảnh bìa (Cover Image)
                                                {!formData.coverImageUrl.trim() && <span className="pm-unset-tag">Chưa thiết lập</span>}
                                            </div>
                                            <div className="pm-cover-preview">
                                                {formData.coverImageUrl.trim() ? (
                                                    <img
                                                        src={
                                                            localAssetPreviews[formData.coverImageUrl.trim()] ||
                                                            resolveMediaUrl(formData.coverImageUrl.trim())
                                                        }
                                                        alt="Ảnh bìa cửa hàng"
                                                    />
                                                ) : (
                                                    <div className="pm-cover-empty">
                                                        <FiImage size={22} />
                                                        <span>Chưa có ảnh bìa — Chọn ảnh để làm nổi bật trang Bio</span>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="pm-media-card__actions">
                                                <button
                                                    type="button"
                                                    className="pm-btn pm-btn--secondary pm-btn--sm"
                                                    onClick={() => setAssetPickerTarget("cover")}
                                                    disabled={isSaving}
                                                >
                                                    <FiImage />
                                                    <span>{formData.coverImageUrl.trim() ? "Đổi ảnh bìa" : "Chọn từ thư viện"}</span>
                                                </button>
                                                {formData.coverImageUrl.trim() && (
                                                    <button
                                                        type="button"
                                                        className="pm-btn pm-btn--ghost-danger pm-btn--sm"
                                                        onClick={() => {
                                                            setFormData((prev) => ({ ...prev, coverImageUrl: "" }));
                                                            setFieldErrors((prev) => ({ ...prev, coverImageUrl: "" }));
                                                            setSuccessMessage("");
                                                        }}
                                                        disabled={isSaving}
                                                    >
                                                        <FiTrash2 />
                                                        <span>Gỡ ảnh bìa</span>
                                                    </button>
                                                )}
                                            </div>
                                            {fieldErrors.coverImageUrl && <p className="pm-error">{fieldErrors.coverImageUrl}</p>}
                                        </div>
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
                            <h2 className="pm-preview-heading">Xem trước trang Bio</h2>
                            <ProfilePreview
                                shopName={formData.shopName}
                                slug={formData.slug}
                                bio={formData.bio}
                                avatarUrl={
                                    localAssetPreviews[formData.avatarUrl.trim()] || formData.avatarUrl
                                }
                                coverImageUrl={
                                    localAssetPreviews[formData.coverImageUrl.trim()] ||
                                    formData.coverImageUrl
                                }
                                themeColor={formData.themeColor}
                                address={formData.address}
                                phone={formData.phone}
                                publicEmail={formData.publicEmail}
                                zaloUrl={formData.zaloUrl}
                                facebookUrl={formData.facebookUrl}
                                instagramUrl={formData.instagramUrl}
                                tiktokUrl={formData.tiktokUrl}
                                websiteUrl={formData.websiteUrl}
                                businessTypeLabel={getBusinessTypeConfig(formData.businessType).label}
                                galleryItems={galleryItems}
                                showPublicLink
                            />
                        </div>
                    </aside>
                </div>

                <AssetLibraryModal
                    isOpen={Boolean(assetPickerTarget)}
                    mode="modal-single"
                    onClose={() => setAssetPickerTarget(null)}
                    onSelectSingle={(asset) => {
                        if (!asset) return;
                        const assetId = asset.id || asset.assetId;
                        if (!assetId) return;
                        const publicPath = `/api/public/assets/${assetId}`;
                        if (asset.url) {
                            setLocalAssetPreviews((prev) => ({
                                ...prev,
                                [publicPath]: asset.url
                            }));
                        }
                        if (assetPickerTarget === "avatar") {
                            setFormData((prev) => ({ ...prev, avatarUrl: publicPath }));
                            setFieldErrors((prev) => ({ ...prev, avatarUrl: "" }));
                        } else if (assetPickerTarget === "cover") {
                            setFormData((prev) => ({ ...prev, coverImageUrl: publicPath }));
                            setFieldErrors((prev) => ({ ...prev, coverImageUrl: "" }));
                        }
                        setGeneralError("");
                        setSuccessMessage("");
                        setAssetPickerTarget(null);
                    }}
                />
            </div>
        </div>
    );
}

export default ProfileManagementPage;
