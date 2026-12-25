import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    FiAlertCircle,
    FiArrowLeft,
    FiArrowRight,
    FiCheck,
    FiCheckCircle,
    FiCoffee,
    FiCopy,
    FiExternalLink,
    FiHeart,
    FiImage,
    FiLayers,
    FiLogOut,
    FiMonitor,
    FiShoppingBag,
    FiSmartphone,
    FiStar,
    FiTrash2,
    FiUser
} from "react-icons/fi";
import BrandLogo from "../../components/BrandLogo";
import { useAuth } from "../../hooks/useAuth";
import { findOnboardingProfile } from "../../context/authContextObject";
import {
    checkSlug,
    createProfile,
    getProfileById,
    updateProfileById
} from "../../services/profileService";
import { getPublicBio } from "../../services/publicService";
import { resolveMediaUrl } from "../../services/galleryService";
import AssetLibraryModal from "../website/builder/AssetLibraryModal";
import ProfilePreview from "./components/ProfilePreview";
import {
    BIO_TYPE_OPTIONS,
    FIRST_BIO_STEPS,
    SLUG_REGEX,
    THEME_OPTIONS,
    buildOnboardingProfilePayload,
    getBioPreviewSuggestions,
    getBioTypeOption,
    inferBioTypeOptionFromProfile,
    slugifyShopName
} from "./firstBioConfig";
import "./onboarding.css";

const BIO_TYPE_ICONS = {
    spa: FiHeart,
    restaurant: FiLayers,
    cafe: FiCoffee,
    shop: FiShoppingBag,
    personal: FiUser
};

function OnboardingPage() {
    const navigate = useNavigate();
    const {
        user,
        profiles,
        activeProfile,
        firstBioOnboardingState,
        setFirstBioOnboardingProgress,
        clearFirstBioOnboardingProgress,
        refreshProfiles,
        logout
    } = useAuth();

    const backendDraftProfile = useMemo(() => findOnboardingProfile(profiles), [profiles]);

    const initialProfile = useMemo(() => {
        if (backendDraftProfile) {
            return backendDraftProfile;
        }
        if (firstBioOnboardingState?.profileId && Array.isArray(profiles)) {
            return (
                profiles.find((item) => item?.id === firstBioOnboardingState.profileId) ||
                activeProfile ||
                null
            );
        }
        return null;
    }, [backendDraftProfile, firstBioOnboardingState, profiles, activeProfile]);

    const [currentStep, setCurrentStep] = useState(
        () => backendDraftProfile?.onboardingStep || firstBioOnboardingState?.step || 1
    );
    const [draftProfileId, setDraftProfileId] = useState(
        () => backendDraftProfile?.id || firstBioOnboardingState?.profileId || null
    );
    const [bioTypeOption, setBioTypeOption] = useState(() =>
        inferBioTypeOptionFromProfile(initialProfile, firstBioOnboardingState?.bioTypeOption)
    );
    const [formData, setFormData] = useState(() => ({
        shopName: initialProfile?.shopName || "",
        slug: initialProfile?.slug || "",
        bio: initialProfile?.bio || "",
        address: initialProfile?.address || "",
        themeColor:
            initialProfile?.themeColor ||
            getBioTypeOption(firstBioOnboardingState?.bioTypeOption || "spa_salon").themeColor,
        avatarUrl: initialProfile?.avatarUrl || "",
        coverImageUrl: initialProfile?.coverImageUrl || ""
    }));
    const [isSlugEdited, setIsSlugEdited] = useState(() => Boolean(initialProfile?.slug));
    const [slugStatus, setSlugStatus] = useState("idle");
    const [fieldErrors, setFieldErrors] = useState({});
    const [generalError, setGeneralError] = useState("");
    const [isSavingDraft, setIsSavingDraft] = useState(false);
    const [isPublishing, setIsPublishing] = useState(false);
    const [publishedResult, setPublishedResult] = useState(null);
    const [previewViewport, setPreviewViewport] = useState("mobile");
    const [assetModalTarget, setAssetModalTarget] = useState(null);
    const [copiedUrl, setCopiedUrl] = useState(false);
    const [hydratedProfileId, setHydratedProfileId] = useState(null);
    const isSubmittingRef = useRef(false);

    useEffect(() => {
        const targetId = backendDraftProfile?.id || firstBioOnboardingState?.profileId;
        if (!targetId || hydratedProfileId === targetId) {
            return;
        }

        let isMounted = true;
        const hydrateDraft = async () => {
            try {
                const res = await getProfileById(targetId);
                const fetched = res?.data?.profile;
                if (!isMounted || !fetched) {
                    return;
                }
                setDraftProfileId(fetched.id);
                setBioTypeOption((prev) =>
                    inferBioTypeOptionFromProfile(fetched, firstBioOnboardingState?.bioTypeOption || prev)
                );
                setFormData({
                    shopName: fetched.shopName || "",
                    slug: fetched.slug || "",
                    bio: fetched.bio || "",
                    address: fetched.address || "",
                    themeColor: fetched.themeColor || "pink",
                    avatarUrl: fetched.avatarUrl || "",
                    coverImageUrl: fetched.coverImageUrl || ""
                });
                setIsSlugEdited(Boolean(fetched.slug));
                const restoredStep =
                    fetched.onboardingStep || firstBioOnboardingState?.step || null;
                if (restoredStep) {
                    setCurrentStep(restoredStep);
                }
                setHydratedProfileId(targetId);
            } catch {
                // Fallback to initialProfile from AuthContext if fetch fails
                if (isMounted) {
                    setHydratedProfileId(targetId);
                }
            }
        };

        hydrateDraft();
        return () => {
            isMounted = false;
        };
    }, [backendDraftProfile, firstBioOnboardingState, hydratedProfileId]);

    useEffect(() => {
        if (currentStep !== 3) {
            return;
        }
        const normalizedSlug = formData.slug.trim().toLowerCase();
        if (!normalizedSlug || !SLUG_REGEX.test(normalizedSlug) || normalizedSlug.length > 100) {
            return;
        }

        const controller = new AbortController();

        const timerId = setTimeout(async () => {
            setSlugStatus("checking");
            try {
                const res = await checkSlug(
                    normalizedSlug,
                    controller.signal,
                    draftProfileId || undefined
                );
                const available = Boolean(res?.data?.available);
                setSlugStatus(available ? "available" : "taken");
            } catch (err) {
                if (err.name === "CanceledError" || err.name === "AbortError") {
                    return;
                }
                setSlugStatus("idle");
            }
        }, 380);

        return () => {
            clearTimeout(timerId);
            controller.abort();
        };
    }, [formData.slug, draftProfileId, currentStep]);

    const persistStepMarker = (nextStep, profileIdOverride = draftProfileId, extra = {}) => {
        setFirstBioOnboardingProgress({
            profileId: profileIdOverride || null,
            step: nextStep,
            bioTypeOption: extra.bioTypeOption || bioTypeOption,
            isPublished: false,
            ...extra
        });
    };

    const handleSelectBioType = (option) => {
        setBioTypeOption(option.id);
        setFormData((prev) => ({
            ...prev,
            themeColor: prev.shopName.trim() ? prev.themeColor : option.themeColor
        }));
        setGeneralError("");
    };

    const handleFieldChange = (field) => (e) => {
        const value = e.target.value;
        setFormData((prev) => {
            const next = { ...prev, [field]: value };
            if (field === "shopName" && !isSlugEdited) {
                next.slug = slugifyShopName(value);
            }
            return next;
        });
        if (field === "shopName" && !isSlugEdited) {
            setSlugStatus("idle");
        }
        setFieldErrors((prev) => ({ ...prev, [field]: "" }));
        setGeneralError("");
    };

    const handleSlugChange = (e) => {
        const value = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
        setIsSlugEdited(true);
        setSlugStatus("idle");
        setFormData((prev) => ({ ...prev, slug: value }));
        setFieldErrors((prev) => ({ ...prev, slug: "" }));
        setGeneralError("");
    };

    const validateStep3 = () => {
        const errors = {};
        const trimmedShop = formData.shopName.trim();
        const normalizedSlug = formData.slug.trim().toLowerCase();

        if (!trimmedShop) {
            errors.shopName = "Vui lòng nhập tên thương hiệu hoặc cửa hàng.";
        } else if (trimmedShop.length > 200) {
            errors.shopName = "Tên thương hiệu tối đa 200 ký tự.";
        }

        if (!normalizedSlug) {
            errors.slug = "Vui lòng nhập đường dẫn Bio.";
        } else if (normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
            errors.slug = "Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang (-).";
        } else if (slugStatus === "taken") {
            errors.slug = "Đường dẫn này đã có người sử dụng. Vui lòng chọn đường dẫn khác.";
        } else if (slugStatus === "checking") {
            errors.slug = "Đang kiểm tra tính khả dụng của đường dẫn...";
        }

        if (formData.bio.trim().length > 1000) {
            errors.bio = "Mô tả giới thiệu tối đa 1000 ký tự.";
        }
        if (formData.address.trim().length > 500) {
            errors.address = "Địa chỉ tối đa 500 ký tự.";
        }

        return errors;
    };

    const saveDraftToBackend = async (nextStep) => {
        if (isSubmittingRef.current) {
            return;
        }
        isSubmittingRef.current = true;
        const payload = {
            ...buildOnboardingProfilePayload(formData, bioTypeOption),
            onboardingStatus: "in_progress",
            onboardingStep: nextStep
        };
        setIsSavingDraft(true);
        setGeneralError("");

        try {
            if (!draftProfileId) {
                const res = await createProfile(payload);
                const created = res?.data?.profile;
                if (!created?.id) {
                    throw new Error("Không nhận được thông tin Bio vừa tạo.");
                }
                setDraftProfileId(created.id);
                setHydratedProfileId(created.id);
                setFirstBioOnboardingProgress({
                    profileId: created.id,
                    step: nextStep,
                    bioTypeOption,
                    isPublished: false
                });
                await refreshProfiles({ preferredProfileId: created.id });
                setCurrentStep(nextStep);
            } else {
                const res = await updateProfileById(draftProfileId, payload);
                const updated = res?.data?.profile;
                persistStepMarker(nextStep, updated?.id || draftProfileId);
                await refreshProfiles({ preferredProfileId: updated?.id || draftProfileId });
                setCurrentStep(nextStep);
            }
        } catch (err) {
            const apiError = err?.response?.data;
            const backendDetails = apiError?.errors;
            if (Array.isArray(backendDetails) && backendDetails.length > 0) {
                const mapped = {};
                backendDetails.forEach((item) => {
                    if (item.field) mapped[item.field] = item.message;
                });
                setFieldErrors(mapped);
            }
            setGeneralError(
                apiError?.message || err.message || "Không thể lưu bản nháp Bio. Vui lòng thử lại."
            );
        } finally {
            isSubmittingRef.current = false;
            setIsSavingDraft(false);
        }
    };

    const handleStep3Continue = async () => {
        const errors = validateStep3();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }
        setFieldErrors({});
        await saveDraftToBackend(4);
    };

    const handleStep4Continue = async () => {
        if (!draftProfileId) {
            setCurrentStep(3);
            return;
        }
        await saveDraftToBackend(5);
    };

    const handleStep5Continue = () => {
        setGeneralError("");
        persistStepMarker(6);
        setCurrentStep(6);
        if (draftProfileId) {
            const payload = {
                ...buildOnboardingProfilePayload(formData, bioTypeOption),
                onboardingStatus: "in_progress",
                onboardingStep: 6
            };
            updateProfileById(draftProfileId, payload).catch(() => {});
        }
    };

    const handleBack = () => {
        setGeneralError("");
        setFieldErrors({});
        const prevStep = Math.max(1, currentStep - 1);
        persistStepMarker(prevStep);
        setCurrentStep(prevStep);
        if (draftProfileId && prevStep >= 2) {
            const payload = {
                ...buildOnboardingProfilePayload(formData, bioTypeOption),
                onboardingStatus: "in_progress",
                onboardingStep: prevStep
            };
            updateProfileById(draftProfileId, payload).catch(() => {});
        }
    };

    const handlePublishBio = async () => {
        if (!draftProfileId) {
            setGeneralError("Chưa có bản nháp Bio để xuất bản.");
            return;
        }
        setIsPublishing(true);
        setGeneralError("");

        try {
            const payload = {
                ...buildOnboardingProfilePayload(formData, bioTypeOption),
                onboardingStatus: "completed",
                onboardingStep: null
            };
            const updateRes = await updateProfileById(draftProfileId, payload);
            const updatedProfile = updateRes?.data?.profile;
            const finalSlug = updatedProfile?.slug || payload.slug;

            // Verify real public Bio endpoint responds before showing published state
            const publicRes = await getPublicBio(finalSlug);
            if (!publicRes?.success || !publicRes?.data?.profile?.slug) {
                throw new Error("Không thể xác minh trang Bio công khai.");
            }

            setPublishedResult({
                slug: finalSlug,
                shopName: updatedProfile?.shopName || payload.shopName,
                publicPath: `/public/${finalSlug}`
            });
        } catch (err) {
            setGeneralError(
                err?.response?.data?.message ||
                    err.message ||
                    "Xuất bản Bio chưa thành công. Vui lòng thử lại."
            );
        } finally {
            setIsPublishing(false);
        }
    };

    const handleGoToDashboard = async () => {
        clearFirstBioOnboardingProgress();
        if (draftProfileId) {
            await refreshProfiles({ preferredProfileId: draftProfileId }).catch(() => {});
        }
        navigate("/dashboard", { replace: true });
    };

    const handleCopyPublicUrl = async () => {
        if (!publishedResult?.publicPath) return;
        const fullUrl =
            typeof window !== "undefined"
                ? `${window.location.origin}${publishedResult.publicPath}`
                : publishedResult.publicPath;
        try {
            await navigator.clipboard.writeText(fullUrl);
            setCopiedUrl(true);
            setTimeout(() => setCopiedUrl(false), 2000);
        } catch {
            setCopiedUrl(false);
        }
    };

    const handleSelectAsset = (asset) => {
        if (!asset?.url || !assetModalTarget) {
            setAssetModalTarget(null);
            return;
        }
        setFormData((prev) => ({
            ...prev,
            [assetModalTarget === "avatar" ? "avatarUrl" : "coverImageUrl"]: asset.url
        }));
        setAssetModalTarget(null);
    };

    const selectedOption = getBioTypeOption(bioTypeOption);
    const previewSuggestions = useMemo(() => getBioPreviewSuggestions(formData), [formData]);
    const progressPercent = Math.round(((currentStep - 1) / (FIRST_BIO_STEPS.length - 1)) * 100);
    const publicPreviewUrl =
        typeof window !== "undefined" && publishedResult?.publicPath
            ? `${window.location.origin}${publishedResult.publicPath}`
            : publishedResult?.publicPath || "";

    return (
        <div className="onboarding-page">
            <div className="onboarding-glow onboarding-glow--top" />
            <div className="onboarding-glow onboarding-glow--bottom" />

            <div className="onboarding-shell onboarding-shell--wide">
                <div className="onboarding-topbar">
                    <BrandLogo size="sm" />
                    <button
                        type="button"
                        className="onboarding-logout-btn"
                        onClick={() => {
                            logout();
                            navigate("/login", { replace: true });
                        }}
                    >
                        <FiLogOut size={14} style={{ marginRight: 6 }} />
                        Đăng xuất
                    </button>
                </div>

                <div className="onboarding-card">
                    <div className="onboarding-progress" aria-label="Tiến trình tạo Bio đầu tiên">
                        <div className="onboarding-progress__track">
                            <div
                                className="onboarding-progress__fill"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                        <div className="onboarding-steps onboarding-steps--six">
                            {FIRST_BIO_STEPS.map((item) => {
                                const isDone = currentStep > item.step || Boolean(publishedResult);
                                const isActive = currentStep === item.step && !publishedResult;
                                return (
                                    <div
                                        key={item.step}
                                        className={`onboarding-step ${isActive ? "is-active" : ""} ${isDone ? "is-done" : ""}`}
                                    >
                                        <span className="onboarding-step__circle">
                                            {isDone ? <FiCheck size={14} /> : item.step}
                                        </span>
                                        <span className="onboarding-step__label">{item.label}</span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {generalError && (
                        <div className="onboarding-alert onboarding-alert--error" role="alert">
                            <FiAlertCircle size={17} />
                            <span>{generalError}</span>
                        </div>
                    )}

                    {/* STEP 1: WELCOME */}
                    {currentStep === 1 && (
                        <div className="onboarding-welcome">
                            <div className="onboarding-welcome__badge">
                                <FiStar size={14} />
                                <span>Your Business. Your Bio.</span>
                            </div>
                            <h1 className="onboarding-title onboarding-title--hero">
                                Chào mừng bạn đến với LongBio
                            </h1>
                            <p className="onboarding-subtitle onboarding-subtitle--hero">
                                Hãy tạo một trang Bio riêng để giới thiệu thương hiệu và kết nối với
                                khách hàng{user?.fullName ? `, ${user.fullName}` : ""}.
                            </p>

                            <div className="onboarding-welcome__highlights">
                                <div className="onboarding-highlight-card">
                                    <strong>Một đường link duy nhất</strong>
                                    <span>Hiển thị thương hiệu, hình ảnh, liên hệ và dịch vụ rõ ràng.</span>
                                </div>
                                <div className="onboarding-highlight-card">
                                    <strong>Không cần làm xong mọi thứ ngay</strong>
                                    <span>Bạn có thể lưu nháp, bỏ qua phần chưa sẵn sàng và sửa bất cứ lúc nào.</span>
                                </div>
                                <div className="onboarding-highlight-card">
                                    <strong>Xem trước trước khi xuất bản</strong>
                                    <span>Kiểm tra giao diện Mobile & Desktop rồi chủ động bấm Xuất bản.</span>
                                </div>
                            </div>

                            <div className="onboarding-actions onboarding-actions--center">
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--primary onboarding-btn--lg"
                                    onClick={() => {
                                        persistStepMarker(2);
                                        setCurrentStep(2);
                                    }}
                                >
                                    Bắt đầu tạo Bio
                                    <FiArrowRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 2: CHOOSE BIO TYPE */}
                    {currentStep === 2 && (
                        <div>
                            <div className="onboarding-card__header">
                                <h1 className="onboarding-title">Bạn đang xây dựng Bio cho ai?</h1>
                                <p className="onboarding-subtitle">
                                    Chọn loại hình phù hợp nhất. Bạn luôn có thể tùy chỉnh thêm trong
                                    Dashboard sau khi tạo.
                                </p>
                            </div>

                            <div className="bio-type-grid">
                                {BIO_TYPE_OPTIONS.map((option) => {
                                    const Icon = BIO_TYPE_ICONS[option.icon] || FiLayers;
                                    const isSelected = bioTypeOption === option.id;
                                    return (
                                        <button
                                            key={option.id}
                                            type="button"
                                            className={`bio-type-card ${isSelected ? "is-selected" : ""}`}
                                            onClick={() => handleSelectBioType(option)}
                                        >
                                            <div className="bio-type-card__top">
                                                <span className="bio-type-card__icon">
                                                    <Icon size={20} />
                                                </span>
                                                <span className="bio-type-card__badge">
                                                    {option.moduleSummary}
                                                </span>
                                            </div>
                                            <h3 className="bio-type-card__title">{option.title}</h3>
                                            <p className="bio-type-card__desc">{option.description}</p>
                                            <p className="bio-type-card__example">{option.exampleText}</p>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="onboarding-actions">
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--secondary"
                                    onClick={handleBack}
                                >
                                    <FiArrowLeft size={16} />
                                    Quay lại
                                </button>
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--primary"
                                    onClick={() => {
                                        persistStepMarker(3);
                                        setCurrentStep(3);
                                    }}
                                >
                                    Tiếp tục với {selectedOption.title}
                                    <FiArrowRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: BRAND INFO + DRAFT SAVE */}
                    {currentStep === 3 && (
                        <div>
                            <div className="onboarding-card__header">
                                <h1 className="onboarding-title">Thông tin thương hiệu</h1>
                                <p className="onboarding-subtitle">
                                    Nhập tên thương hiệu và đường dẫn Bio. Thông tin sẽ được lưu nháp an
                                    toàn vào tài khoản của bạn.
                                </p>
                            </div>

                            <div className="onboarding-form">
                                <div className="onboarding-field">
                                    <label htmlFor="onb-shopName">
                                        Tên thương hiệu / Cửa hàng <span className="required">*</span>
                                    </label>
                                    <input
                                        id="onb-shopName"
                                        type="text"
                                        placeholder="VD: Glow Studio Spa hoặc Hiên Cà Phê"
                                        value={formData.shopName}
                                        onChange={handleFieldChange("shopName")}
                                        maxLength={200}
                                    />
                                    {fieldErrors.shopName && (
                                        <span className="onboarding-error-text">{fieldErrors.shopName}</span>
                                    )}
                                </div>

                                <div className="onboarding-field">
                                    <label htmlFor="onb-slug">
                                        Đường dẫn Bio (Slug) <span className="required">*</span>
                                    </label>
                                    <div className="onboarding-slug-wrap">
                                        <span className="onboarding-slug-prefix">/public/</span>
                                        <input
                                            id="onb-slug"
                                            type="text"
                                            placeholder="glow-studio-spa"
                                            value={formData.slug}
                                            onChange={handleSlugChange}
                                            maxLength={100}
                                        />
                                    </div>
                                    <div className="onboarding-slug-status">
                                        {slugStatus === "checking" && (
                                            <span className="status-checking">Đang kiểm tra đường dẫn...</span>
                                        )}
                                        {slugStatus === "available" && (
                                            <span className="status-available">
                                                <FiCheckCircle size={14} /> Đường dẫn khả dụng
                                            </span>
                                        )}
                                        {slugStatus === "taken" && (
                                            <span className="status-taken">
                                                <FiAlertCircle size={14} /> Đường dẫn đã được sử dụng
                                            </span>
                                        )}
                                    </div>
                                    {fieldErrors.slug && (
                                        <span className="onboarding-error-text">{fieldErrors.slug}</span>
                                    )}
                                </div>

                                <div className="onboarding-field">
                                    <label htmlFor="onb-bio">Mô tả ngắn (không bắt buộc)</label>
                                    <textarea
                                        id="onb-bio"
                                        rows={3}
                                        placeholder="Giới thiệu ngắn gọn về phong cách, sản phẩm hoặc điểm nổi bật của bạn..."
                                        value={formData.bio}
                                        onChange={handleFieldChange("bio")}
                                        maxLength={1000}
                                    />
                                    {fieldErrors.bio && (
                                        <span className="onboarding-error-text">{fieldErrors.bio}</span>
                                    )}
                                </div>

                                <div className="onboarding-field">
                                    <label htmlFor="onb-address">Địa chỉ (không bắt buộc)</label>
                                    <input
                                        id="onb-address"
                                        type="text"
                                        placeholder="VD: 120 Nguyễn Huệ, Quận 1, TP.HCM"
                                        value={formData.address}
                                        onChange={handleFieldChange("address")}
                                        maxLength={500}
                                    />
                                    {fieldErrors.address && (
                                        <span className="onboarding-error-text">{fieldErrors.address}</span>
                                    )}
                                </div>

                                <div className="onboarding-field">
                                    <label>Màu chủ đạo</label>
                                    <div className="theme-swatches">
                                        {THEME_OPTIONS.map((t) => (
                                            <button
                                                key={t.id}
                                                type="button"
                                                className={`theme-swatch ${formData.themeColor === t.id ? "is-selected" : ""}`}
                                                onClick={() =>
                                                    setFormData((prev) => ({ ...prev, themeColor: t.id }))
                                                }
                                                aria-label={`Chọn màu ${t.label}`}
                                            >
                                                <span
                                                    className="theme-swatch__dot"
                                                    style={{ backgroundColor: t.hex }}
                                                />
                                                <span>{t.label}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="onboarding-actions">
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--secondary"
                                    onClick={handleBack}
                                    disabled={isSavingDraft}
                                >
                                    <FiArrowLeft size={16} />
                                    Quay lại
                                </button>
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--primary"
                                    onClick={handleStep3Continue}
                                    disabled={isSavingDraft}
                                >
                                    {isSavingDraft ? "Đang lưu nháp..." : "Lưu nháp & Tiếp tục"}
                                    <FiArrowRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 4: AVATAR & COVER IMAGE */}
                    {currentStep === 4 && (
                        <div>
                            <div className="onboarding-card__header">
                                <h1 className="onboarding-title">Hoàn thiện hình ảnh</h1>
                                <p className="onboarding-subtitle">
                                    Tải lên hoặc chọn ảnh đại diện và ảnh bìa từ thư viện. Bạn cũng có thể
                                    bỏ qua bước này để thêm sau.
                                </p>
                            </div>

                            <div className="onboarding-media-grid">
                                <div className="onboarding-media-box">
                                    <div className="onboarding-media-box__head">
                                        <strong>Ảnh đại diện (Avatar)</strong>
                                        <span>Khuyến nghị ảnh vuông 1:1</span>
                                    </div>
                                    <div className="onboarding-media-preview onboarding-media-preview--avatar">
                                        {formData.avatarUrl ? (
                                            <img
                                                src={resolveMediaUrl(formData.avatarUrl)}
                                                alt="Avatar xem trước"
                                            />
                                        ) : (
                                            <div className="onboarding-media-placeholder">
                                                <FiImage size={24} />
                                                <span>Chưa có ảnh đại diện</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="onboarding-media-actions">
                                        <button
                                            type="button"
                                            className="onboarding-btn onboarding-btn--secondary"
                                            onClick={() => setAssetModalTarget("avatar")}
                                        >
                                            <FiImage size={15} />
                                            {formData.avatarUrl ? "Đổi Avatar" : "Chọn / Tải Avatar"}
                                        </button>
                                        {formData.avatarUrl && (
                                            <button
                                                type="button"
                                                className="onboarding-icon-remove"
                                                onClick={() =>
                                                    setFormData((prev) => ({ ...prev, avatarUrl: "" }))
                                                }
                                                aria-label="Xóa ảnh đại diện"
                                            >
                                                <FiTrash2 size={15} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <div className="onboarding-media-box">
                                    <div className="onboarding-media-box__head">
                                        <strong>Ảnh bìa (Cover Image)</strong>
                                        <span>Khuyến nghị ảnh ngang 16:9</span>
                                    </div>
                                    <div className="onboarding-media-preview onboarding-media-preview--cover">
                                        {formData.coverImageUrl ? (
                                            <img
                                                src={resolveMediaUrl(formData.coverImageUrl)}
                                                alt="Ảnh bìa xem trước"
                                            />
                                        ) : (
                                            <div className="onboarding-media-placeholder">
                                                <FiImage size={24} />
                                                <span>Chưa có ảnh bìa</span>
                                            </div>
                                        )}
                                    </div>
                                    <div className="onboarding-media-actions">
                                        <button
                                            type="button"
                                            className="onboarding-btn onboarding-btn--secondary"
                                            onClick={() => setAssetModalTarget("cover")}
                                        >
                                            <FiImage size={15} />
                                            {formData.coverImageUrl ? "Đổi ảnh bìa" : "Chọn / Tải ảnh bìa"}
                                        </button>
                                        {formData.coverImageUrl && (
                                            <button
                                                type="button"
                                                className="onboarding-icon-remove"
                                                onClick={() =>
                                                    setFormData((prev) => ({ ...prev, coverImageUrl: "" }))
                                                }
                                                aria-label="Xóa ảnh bìa"
                                            >
                                                <FiTrash2 size={15} />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="onboarding-actions">
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--secondary"
                                    onClick={handleBack}
                                    disabled={isSavingDraft}
                                >
                                    <FiArrowLeft size={16} />
                                    Quay lại
                                </button>
                                <div className="onboarding-actions__right">
                                    <button
                                        type="button"
                                        className="onboarding-btn onboarding-btn--ghost"
                                        onClick={handleStep4Continue}
                                        disabled={isSavingDraft}
                                    >
                                        Bỏ qua bước này
                                    </button>
                                    <button
                                        type="button"
                                        className="onboarding-btn onboarding-btn--primary"
                                        onClick={handleStep4Continue}
                                        disabled={isSavingDraft}
                                    >
                                        {isSavingDraft ? "Đang lưu..." : "Tiếp tục xem trước"}
                                        <FiArrowRight size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 5: PREVIEW BIO */}
                    {currentStep === 5 && (
                        <div>
                            <div className="onboarding-card__header">
                                <h1 className="onboarding-title">Xem trước trang Bio của bạn</h1>
                                <p className="onboarding-subtitle">
                                    Kiểm tra nhanh giao diện trên điện thoại và máy tính trước khi xuất
                                    bản.
                                </p>
                            </div>

                            <div className="onboarding-preview-toolbar">
                                <div className="onboarding-viewport-toggle" role="group" aria-label="Chế độ xem trước">
                                    <button
                                        type="button"
                                        className={previewViewport === "mobile" ? "is-active" : ""}
                                        onClick={() => setPreviewViewport("mobile")}
                                    >
                                        <FiSmartphone size={15} />
                                        Mobile
                                    </button>
                                    <button
                                        type="button"
                                        className={previewViewport === "desktop" ? "is-active" : ""}
                                        onClick={() => setPreviewViewport("desktop")}
                                    >
                                        <FiMonitor size={15} />
                                        Desktop
                                    </button>
                                </div>
                            </div>

                            <div
                                className={`onboarding-preview-frame ${
                                    previewViewport === "mobile" ? "is-mobile" : "is-desktop"
                                }`}
                            >
                                <ProfilePreview
                                    shopName={formData.shopName}
                                    slug={formData.slug}
                                    bio={formData.bio}
                                    address={formData.address}
                                    avatarUrl={formData.avatarUrl}
                                    coverImageUrl={formData.coverImageUrl}
                                    themeColor={formData.themeColor}
                                    businessTypeLabel={selectedOption.title}
                                    showPublicLink={false}
                                />
                            </div>

                            {previewSuggestions.length > 0 && (
                                <div className="onboarding-suggestions">
                                    <strong>Gợi ý nhỏ (không bắt buộc):</strong>
                                    <ul>
                                        {previewSuggestions.map((tip) => (
                                            <li key={tip}>{tip}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            <div className="onboarding-actions">
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--secondary"
                                    onClick={handleBack}
                                >
                                    <FiArrowLeft size={16} />
                                    Quay lại chỉnh sửa
                                </button>
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--primary"
                                    onClick={handleStep5Continue}
                                >
                                    Tiếp tục xuất bản
                                    <FiArrowRight size={16} />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* STEP 6: PUBLISH & SHARE */}
                    {currentStep === 6 && (
                        <div>
                            {!publishedResult ? (
                                <>
                                    <div className="onboarding-card__header">
                                        <h1 className="onboarding-title">Sẵn sàng xuất bản Bio</h1>
                                        <p className="onboarding-subtitle">
                                            Trang Bio của bạn đã sẵn sàng hoạt động. Bạn có thể tiếp tục cập
                                            nhật thêm dịch vụ, menu hoặc thư viện ảnh trong Dashboard bất cứ
                                            lúc nào.
                                        </p>
                                    </div>

                                    <div className="onboarding-summary-card">
                                        <div className="onboarding-summary-row">
                                            <span>Thương hiệu</span>
                                            <strong>{formData.shopName}</strong>
                                        </div>
                                        <div className="onboarding-summary-row">
                                            <span>Loại Bio</span>
                                            <strong>{selectedOption.title}</strong>
                                        </div>
                                        <div className="onboarding-summary-row">
                                            <span>Đường dẫn công khai</span>
                                            <code>/public/{formData.slug}</code>
                                        </div>
                                        <div className="onboarding-summary-row">
                                            <span>Hình ảnh</span>
                                            <strong>
                                                {formData.avatarUrl || formData.coverImageUrl
                                                    ? "Đã thiết lập"
                                                    : "Chưa thêm (có thể thêm sau)"}
                                            </strong>
                                        </div>
                                    </div>

                                    <div className="onboarding-actions">
                                        <button
                                            type="button"
                                            className="onboarding-btn onboarding-btn--secondary"
                                            onClick={handleBack}
                                            disabled={isPublishing}
                                        >
                                            <FiArrowLeft size={16} />
                                            Quay lại
                                        </button>
                                        <button
                                            type="button"
                                            className="onboarding-btn onboarding-btn--primary"
                                            onClick={handlePublishBio}
                                            disabled={isPublishing}
                                        >
                                            {isPublishing ? "Đang xuất bản..." : "Xuất bản Bio"}
                                            <FiCheckCircle size={16} />
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="onboarding-published">
                                    <div className="onboarding-published__icon">
                                        <FiCheckCircle size={34} />
                                    </div>
                                    <h1 className="onboarding-title">
                                        Trang Bio của bạn đã được xuất bản!
                                    </h1>
                                    <p className="onboarding-subtitle">
                                        Chia sẻ đường dẫn này trên Facebook, TikTok, Instagram hoặc gửi trực
                                        tiếp cho khách hàng của <strong>{publishedResult.shopName}</strong>.
                                    </p>

                                    <div className="onboarding-published__url-box">
                                        <code>{publicPreviewUrl}</code>
                                        <button
                                            type="button"
                                            className="onboarding-btn onboarding-btn--secondary"
                                            onClick={handleCopyPublicUrl}
                                        >
                                            <FiCopy size={15} />
                                            {copiedUrl ? "Đã sao chép" : "Sao chép URL"}
                                        </button>
                                    </div>

                                    <div className="onboarding-actions onboarding-actions--center">
                                        <a
                                            href={publishedResult.publicPath}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="onboarding-btn onboarding-btn--secondary"
                                        >
                                            <FiExternalLink size={16} />
                                            Mở trang Bio
                                        </a>
                                        <button
                                            type="button"
                                            className="onboarding-btn onboarding-btn--primary"
                                            onClick={handleGoToDashboard}
                                        >
                                            Đi đến Dashboard
                                            <FiArrowRight size={16} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {assetModalTarget && (
                <AssetLibraryModal
                    isOpen={Boolean(assetModalTarget)}
                    mode="modal-single"
                    title={
                        assetModalTarget === "avatar"
                            ? "Chọn hoặc tải lên ảnh đại diện"
                            : "Chọn hoặc tải lên ảnh bìa"
                    }
                    onClose={() => setAssetModalTarget(null)}
                    onSelectSingle={handleSelectAsset}
                />
            )}
        </div>
    );
}

export default OnboardingPage;
