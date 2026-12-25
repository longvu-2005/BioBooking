const profileService = require("../services/profileService");
const { isSafeImageUrl } = require("../website/assets/assetReferenceHelper");
const {
    DEFAULT_BUSINESS_TYPE,
    validateBusinessTypeAndModules
} = require("../config/businessModules");

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_THEME_COLORS = ["pink", "purple", "blue", "green", "orange"];

const isValidHttpUrl = (value) => {
    try {
        const parsed = new URL(String(value || "").trim());
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
        return false;
    }
};

const validateOptionalLength = (value, maxLength, fieldName, label) => {
    if (value === undefined || value === null || value === "") {
        return null;
    }
    if (typeof value !== "string") {
        return { field: fieldName, message: `${label} phải là chuỗi ký tự.` };
    }
    if (value.trim().length > maxLength) {
        return { field: fieldName, message: `${label} không được vượt quá ${maxLength} ký tự.` };
    }
    return null;
};

const validateProfilePayload = (body, { isCreate = false } = {}) => {
    const {
        shopName,
        slug,
        bio,
        avatarUrl,
        coverImageUrl,
        address,
        phone,
        publicEmail,
        zaloUrl,
        facebookUrl,
        instagramUrl,
        tiktokUrl,
        websiteUrl,
        themeColor,
        businessType,
        enabledModules,
        onboardingStatus,
        onboardingStep
    } = body || {};

    if (!shopName || typeof shopName !== "string" || shopName.trim().length === 0) {
        return { error: { field: "shopName", message: "Tên tiệm là bắt buộc." } };
    }

    if (shopName.trim().length > 200) {
        return { error: { field: "shopName", message: "Tên tiệm không được vượt quá 200 ký tự." } };
    }

    if (!slug || typeof slug !== "string" || slug.trim().length === 0) {
        return { error: { field: "slug", message: "Liên kết tùy chỉnh (slug) là bắt buộc." } };
    }

    const normalizedSlug = slug.trim().toLowerCase();
    if (normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
        return {
            error: {
                field: "slug",
                message: "Slug chỉ được chứa chữ thường, số và dấu gạch ngang (ví dụ: lan-nail-spa)."
            }
        };
    }

    const optionalChecks = [
        validateOptionalLength(bio, 1000, "bio", "Giới thiệu"),
        validateOptionalLength(avatarUrl, 500, "avatarUrl", "Ảnh đại diện"),
        validateOptionalLength(coverImageUrl, 500, "coverImageUrl", "Ảnh bìa"),
        validateOptionalLength(address, 500, "address", "Địa chỉ"),
        validateOptionalLength(phone, 20, "phone", "Số điện thoại"),
        validateOptionalLength(publicEmail, 255, "publicEmail", "Email công khai"),
        validateOptionalLength(zaloUrl, 500, "zaloUrl", "Zalo URL"),
        validateOptionalLength(facebookUrl, 500, "facebookUrl", "Facebook URL"),
        validateOptionalLength(instagramUrl, 500, "instagramUrl", "Instagram URL"),
        validateOptionalLength(tiktokUrl, 500, "tiktokUrl", "TikTok URL"),
        validateOptionalLength(websiteUrl, 500, "websiteUrl", "Website URL"),
        validateOptionalLength(themeColor, 30, "themeColor", "Màu chủ đề")
    ];

    const firstOptionalError = optionalChecks.find(Boolean);
    if (firstOptionalError) {
        return { error: firstOptionalError };
    }

    if (typeof avatarUrl === "string" && avatarUrl.trim() && !isSafeImageUrl(avatarUrl)) {
        return {
            error: {
                field: "avatarUrl",
                message: "Ảnh đại diện phải là đường dẫn http/https hoặc ảnh từ Asset Library."
            }
        };
    }

    if (typeof coverImageUrl === "string" && coverImageUrl.trim() && !isSafeImageUrl(coverImageUrl)) {
        return {
            error: {
                field: "coverImageUrl",
                message: "Ảnh bìa phải là đường dẫn http/https hoặc ảnh từ Asset Library."
            }
        };
    }

    if (typeof publicEmail === "string" && publicEmail.trim() && !EMAIL_REGEX.test(publicEmail.trim())) {
        return {
            error: {
                field: "publicEmail",
                message: "Email công khai không đúng định dạng."
            }
        };
    }

    for (const [val, field, label] of [
        [instagramUrl, "instagramUrl", "Instagram URL"],
        [tiktokUrl, "tiktokUrl", "TikTok URL"],
        [websiteUrl, "websiteUrl", "Website URL"]
    ]) {
        if (typeof val === "string" && val.trim() && !isValidHttpUrl(val)) {
            return {
                error: {
                    field,
                    message: `${label} phải là đường dẫn http:// hoặc https:// hợp lệ.`
                }
            };
        }
    }

    const normalizedTheme = typeof themeColor === "string" && themeColor.trim()
        ? themeColor.trim().toLowerCase()
        : "pink";

    if (!ALLOWED_THEME_COLORS.includes(normalizedTheme)) {
        return {
            error: {
                field: "themeColor",
                message: "Màu chủ đề chỉ hỗ trợ: pink, purple, blue, green, orange."
            }
        };
    }

    let resolvedBusinessType = businessType;
    let resolvedEnabledModules = enabledModules;

    if (isCreate || businessType !== undefined) {
        const btCheck = validateBusinessTypeAndModules(
            businessType,
            enabledModules,
            DEFAULT_BUSINESS_TYPE
        );
        if (!btCheck.valid) {
            return { error: { field: btCheck.field, message: btCheck.message } };
        }
        resolvedBusinessType = btCheck.businessType;
        resolvedEnabledModules = btCheck.enabledModules;
    }

    let resolvedOnboardingStatus;
    if (onboardingStatus !== undefined) {
        const normalizedOnboarding =
            typeof onboardingStatus === "string" ? onboardingStatus.trim().toLowerCase() : "";
        if (!["in_progress", "completed"].includes(normalizedOnboarding)) {
            return {
                error: {
                    field: "onboardingStatus",
                    message: "Trạng thái onboarding không hợp lệ."
                }
            };
        }
        resolvedOnboardingStatus = normalizedOnboarding;
    }

    let resolvedOnboardingStep;
    if (onboardingStep !== undefined) {
        if (onboardingStep === null) {
            resolvedOnboardingStep = null;
        } else {
            const parsedStep = Number(onboardingStep);
            if (!Number.isInteger(parsedStep) || parsedStep < 1 || parsedStep > 6) {
                return {
                    error: {
                        field: "onboardingStep",
                        message: "Bước onboarding phải nằm trong khoảng từ 1 đến 6."
                    }
                };
            }
            resolvedOnboardingStep = parsedStep;
        }
    }

    return {
        data: {
            shopName,
            slug: normalizedSlug,
            bio,
            avatarUrl,
            coverImageUrl,
            address,
            phone,
            publicEmail,
            zaloUrl,
            facebookUrl,
            instagramUrl,
            tiktokUrl,
            websiteUrl,
            themeColor: normalizedTheme,
            businessType: resolvedBusinessType,
            enabledModules: resolvedEnabledModules,
            ...(resolvedOnboardingStatus !== undefined
                ? { onboardingStatus: resolvedOnboardingStatus }
                : {}),
            ...(resolvedOnboardingStep !== undefined
                ? { onboardingStep: resolvedOnboardingStep }
                : {})
        }
    };
};

const createProfile = async (req, res, next) => {
    try {
        const validation = validateProfilePayload(req.body, { isCreate: true });
        if (validation.error) {
            return res.status(400).json({
                success: false,
                ...validation.error
            });
        }

        const profile = await profileService.createProfile(req.user.id, req.user.role, validation.data);

        return res.status(201).json({
            success: true,
            message: "Tạo Profile thành công.",
            data: { profile }
        });
    } catch (error) {
        return next(error);
    }
};

const getMyProfile = async (req, res, next) => {
    try {
        const profile = await profileService.getMyProfile(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Lấy thông tin Profile thành công.",
            data: { profile }
        });
    } catch (error) {
        return next(error);
    }
};

const updateMyProfile = async (req, res, next) => {
    try {
        const validation = validateProfilePayload(req.body, { isCreate: false });
        if (validation.error) {
            return res.status(400).json({
                success: false,
                ...validation.error
            });
        }

        const profile = await profileService.updateMyProfile(req.user.id, req.user.role, validation.data);

        return res.status(200).json({
            success: true,
            message: "Cập nhật thông tin cửa hàng thành công.",
            data: { profile }
        });
    } catch (error) {
        return next(error);
    }
};

const checkSlug = async (req, res, next) => {
    try {
        const data = await profileService.checkSlugAvailability(req.params.slug || "", req.user.id);

        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return next(error);
    }
};

const updateMyBusinessModules = async (req, res, next) => {
    try {
        const profile = await profileService.updateMyBusinessModules(
            req.user.id,
            req.user.role,
            req.body || {}
        );

        return res.status(200).json({
            success: true,
            message: "Cập nhật cấu hình loại hình và module thành công.",
            data: { profile }
        });
    } catch (error) {
        return next(error);
    }
};

const getBusinessTypes = async (_req, res, next) => {
    try {
        const data = profileService.getBusinessMetadata();
        return res.status(200).json({
            success: true,
            data
        });
    } catch (error) {
        return next(error);
    }
};

const listProfiles = async (req, res, next) => {
    try {
        const profiles = await profileService.listMyProfiles(req.user.id, req.user.role);

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách cửa hàng thành công.",
            data: { profiles }
        });
    } catch (error) {
        return next(error);
    }
};

const getProfileById = async (req, res, next) => {
    try {
        const profile = await profileService.getProfileById(
            req.user.id,
            req.user.role,
            req.params.profileId
        );

        return res.status(200).json({
            success: true,
            message: "Lấy thông tin Profile thành công.",
            data: { profile }
        });
    } catch (error) {
        return next(error);
    }
};

const updateProfileById = async (req, res, next) => {
    try {
        const validation = validateProfilePayload(req.body, { isCreate: false });
        if (validation.error) {
            return res.status(400).json({
                success: false,
                ...validation.error
            });
        }

        const profile = await profileService.updateProfileById(
            req.user.id,
            req.user.role,
            req.params.profileId,
            validation.data
        );

        return res.status(200).json({
            success: true,
            message: "Cập nhật thông tin cửa hàng thành công.",
            data: { profile }
        });
    } catch (error) {
        return next(error);
    }
};

const updateProfileModulesById = async (req, res, next) => {
    try {
        const profile = await profileService.updateProfileModulesById(
            req.user.id,
            req.user.role,
            req.params.profileId,
            req.body || {}
        );

        return res.status(200).json({
            success: true,
            message: "Cập nhật cấu hình loại hình và module thành công.",
            data: { profile }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    createProfile,
    listProfiles,
    getMyProfile,
    getProfileById,
    updateMyProfile,
    updateProfileById,
    updateMyBusinessModules,
    updateProfileModulesById,
    getBusinessTypes,
    checkSlug
};
