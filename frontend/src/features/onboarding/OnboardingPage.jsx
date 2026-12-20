import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FiAlertCircle, FiArrowLeft, FiArrowRight } from "react-icons/fi";
import BrandLogo from "../../components/BrandLogo";
import { useAuth } from "../../hooks/useAuth";
import { checkSlug, createProfile } from "../../services/profileService";
import { SLUG_REGEX, toSlugSuggestion } from "../../utils/validators";
import BrandIdentityStep from "./components/BrandIdentityStep";
import BusinessInformationStep from "./components/BusinessInformationStep";
import ContactInformationStep from "./components/ContactInformationStep";
import OnboardingProgress from "./components/OnboardingProgress";
import "./onboarding.css";

const PHONE_REGEX = /^[0-9+\-\s().]{7,20}$/;

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(value);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

function OnboardingPage() {
    const navigate = useNavigate();
    const { setAuthSession, logout } = useAuth();

    const [currentStep, setCurrentStep] = useState(1);
    const [isSlugEdited, setIsSlugEdited] = useState(false);
    const [slugCheck, setSlugCheck] = useState({ slug: "", status: "idle" });
    const [fieldErrors, setFieldErrors] = useState({});
    const [generalError, setGeneralError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        shopName: "",
        slug: "",
        businessType: "spa_salon",
        bio: "",
        address: "",
        phone: "",
        zaloUrl: "",
        facebookUrl: "",
        avatarUrl: "",
        themeColor: "pink"
    });

    const normalizedSlug = formData.slug.trim().toLowerCase();
    const slugStatus = !normalizedSlug
        ? "idle"
        : normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)
        ? "invalid"
        : slugCheck.slug === normalizedSlug
        ? slugCheck.status
        : "checking";

    useEffect(() => {
        if (!normalizedSlug || normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
            return undefined;
        }

        const controller = new AbortController();

        const timerId = window.setTimeout(async () => {
            try {
                const res = await checkSlug(normalizedSlug, controller.signal);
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
    }, [normalizedSlug]);

    const handleShopNameChange = (e) => {
        const value = e.target.value;
        setFormData((prev) => ({
            ...prev,
            shopName: value,
            slug: isSlugEdited ? prev.slug : toSlugSuggestion(value)
        }));
        setFieldErrors((prev) => ({ ...prev, shopName: "", ...(isSlugEdited ? {} : { slug: "" }) }));
        setGeneralError("");
    };

    const handleSlugChange = (e) => {
        const value = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
        setIsSlugEdited(true);
        setFormData((prev) => ({ ...prev, slug: value }));
        setFieldErrors((prev) => ({ ...prev, slug: "" }));
        setGeneralError("");
    };

    const handleFieldChange = (field) => (e) => {
        const value = e.target.value;
        setFormData((prev) => ({ ...prev, [field]: value }));
        setFieldErrors((prev) => ({ ...prev, [field]: "" }));
        setGeneralError("");
    };

    const handleThemeSelect = (color) => {
        setFormData((prev) => ({ ...prev, themeColor: color }));
        setGeneralError("");
    };

    const validateStep1 = () => {
        const errors = {};
        const trimmedShop = formData.shopName.trim();
        const normalizedSlug = formData.slug.trim().toLowerCase();

        if (!trimmedShop) {
            errors.shopName = "Shop Name is required.";
        } else if (trimmedShop.length > 200) {
            errors.shopName = "Shop Name cannot exceed 200 characters.";
        }

        if (!normalizedSlug) {
            errors.slug = "Slug is required.";
        } else if (normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
            errors.slug = "Slug must contain only lowercase letters, numbers, and hyphens.";
        } else if (slugStatus === "taken") {
            errors.slug = "This slug is already taken. Please choose another.";
        } else if (slugStatus === "checking") {
            errors.slug = "Please wait while we check slug availability.";
        }

        if (formData.bio.trim().length > 1000) {
            errors.bio = "Bio cannot exceed 1000 characters.";
        }

        return errors;
    };

    const validateStep2 = () => {
        const errors = {};
        const phone = formData.phone.trim();
        const zalo = formData.zaloUrl.trim();
        const facebook = formData.facebookUrl.trim();

        if (formData.address.trim().length > 500) {
            errors.address = "Address cannot exceed 500 characters.";
        }

        if (phone && !PHONE_REGEX.test(phone)) {
            errors.phone = "Please enter a valid phone number (7-20 digits).";
        }

        if (zalo && (!isValidHttpUrl(zalo) || zalo.length > 500)) {
            errors.zaloUrl = "Please enter a valid http/https Zalo URL.";
        }

        if (facebook && (!isValidHttpUrl(facebook) || facebook.length > 500)) {
            errors.facebookUrl = "Please enter a valid http/https Facebook URL.";
        }

        return errors;
    };

    const validateStep3 = () => {
        const errors = {};
        const avatar = formData.avatarUrl.trim();

        if (avatar && (!isValidHttpUrl(avatar) || avatar.length > 500)) {
            errors.avatarUrl = "Please enter a valid http/https Avatar URL.";
        }

        return errors;
    };

    const handleContinue = () => {
        setGeneralError("");
        const errors = currentStep === 1 ? validateStep1() : validateStep2();

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setFieldErrors({});
        setCurrentStep((prev) => Math.min(3, prev + 1));
    };

    const handlePrevious = () => {
        setGeneralError("");
        setFieldErrors({});
        setCurrentStep((prev) => Math.max(1, prev - 1));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (currentStep < 3) {
            handleContinue();
            return;
        }

        if (isSubmitting) {
            return;
        }

        setGeneralError("");
        const step3Errors = validateStep3();
        if (Object.keys(step3Errors).length > 0) {
            setFieldErrors(step3Errors);
            return;
        }

        setIsSubmitting(true);
        try {
            const payload = {
                shopName: formData.shopName.trim(),
                slug: formData.slug.trim().toLowerCase(),
                businessType: formData.businessType || "spa_salon",
                bio: formData.bio.trim(),
                address: formData.address.trim(),
                phone: formData.phone.trim(),
                zaloUrl: formData.zaloUrl.trim(),
                facebookUrl: formData.facebookUrl.trim(),
                avatarUrl: formData.avatarUrl.trim(),
                themeColor: formData.themeColor
            };

            const result = await createProfile(payload);
            const createdProfile = result?.data?.profile;

            if (createdProfile) {
                setAuthSession({ profile: createdProfile });
            }

            navigate("/dashboard", { replace: true });
        } catch (error) {
            const resData = error.response?.data;
            const message = resData?.message || "Failed to create profile. Please try again.";
            const field = resData?.field;

            setGeneralError(message);
            if (field) {
                setFieldErrors((prev) => ({ ...prev, [field]: message }));
                if (["shopName", "slug", "bio"].includes(field)) {
                    setCurrentStep(1);
                } else if (["address", "phone", "zaloUrl", "facebookUrl"].includes(field)) {
                    setCurrentStep(2);
                }
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <div className="onboarding-page">
            <div className="onboarding-glow onboarding-glow--top" aria-hidden="true" />
            <div className="onboarding-glow onboarding-glow--bottom" aria-hidden="true" />

            <div className="onboarding-shell">
                <header className="onboarding-topbar">
                    <BrandLogo />
                    <button type="button" className="onboarding-logout-btn" onClick={handleLogout}>
                        Sign out
                    </button>
                </header>

                <main className="onboarding-card">
                    <div className="onboarding-card__header">
                        <h1 className="onboarding-title">Set up your business</h1>
                        <p className="onboarding-subtitle">
                            Complete these 3 quick steps to launch your LongBio booking page.
                        </p>
                    </div>

                    <OnboardingProgress currentStep={currentStep} />

                    {generalError && (
                        <div className="onboarding-alert" role="alert">
                            <FiAlertCircle className="onboarding-alert__icon" />
                            <span>{generalError}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} noValidate>
                        {currentStep === 1 && (
                            <BusinessInformationStep
                                formData={formData}
                                fieldErrors={fieldErrors}
                                slugStatus={slugStatus}
                                onShopNameChange={handleShopNameChange}
                                onSlugChange={handleSlugChange}
                                onFieldChange={handleFieldChange}
                                isSubmitting={isSubmitting}
                            />
                        )}

                        {currentStep === 2 && (
                            <ContactInformationStep
                                formData={formData}
                                fieldErrors={fieldErrors}
                                onFieldChange={handleFieldChange}
                                isSubmitting={isSubmitting}
                            />
                        )}

                        {currentStep === 3 && (
                            <BrandIdentityStep
                                formData={formData}
                                fieldErrors={fieldErrors}
                                onFieldChange={handleFieldChange}
                                onThemeSelect={handleThemeSelect}
                                isSubmitting={isSubmitting}
                            />
                        )}

                        <div className="onboarding-actions">
                            {currentStep > 1 ? (
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--secondary"
                                    onClick={handlePrevious}
                                    disabled={isSubmitting}
                                >
                                    <FiArrowLeft />
                                    <span>Previous</span>
                                </button>
                            ) : (
                                <span />
                            )}

                            {currentStep < 3 ? (
                                <button
                                    type="button"
                                    className="onboarding-btn onboarding-btn--primary"
                                    onClick={handleContinue}
                                    disabled={isSubmitting}
                                >
                                    <span>Continue</span>
                                    <FiArrowRight />
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    className="onboarding-btn onboarding-btn--primary"
                                    disabled={isSubmitting}
                                >
                                    <span>{isSubmitting ? "Creating Profile..." : "Complete Setup"}</span>
                                </button>
                            )}
                        </div>
                    </form>
                </main>
            </div>
        </div>
    );
}

export default OnboardingPage;
