const profileService = require("../services/profileService");

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_THEME_COLORS = ["pink", "purple", "blue", "green", "orange"];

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

const validateProfilePayload = (body) => {
    const {
        shopName,
        slug,
        bio,
        avatarUrl,
        address,
        phone,
        zaloUrl,
        facebookUrl,
        themeColor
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
        validateOptionalLength(address, 500, "address", "Địa chỉ"),
        validateOptionalLength(phone, 20, "phone", "Số điện thoại"),
        validateOptionalLength(zaloUrl, 500, "zaloUrl", "Zalo URL"),
        validateOptionalLength(facebookUrl, 500, "facebookUrl", "Facebook URL"),
        validateOptionalLength(themeColor, 30, "themeColor", "Màu chủ đề")
    ];

    const firstOptionalError = optionalChecks.find(Boolean);
    if (firstOptionalError) {
        return { error: firstOptionalError };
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

    return {
        data: {
            shopName,
            slug: normalizedSlug,
            bio,
            avatarUrl,
            address,
            phone,
            zaloUrl,
            facebookUrl,
            themeColor: normalizedTheme
        }
    };
};

const createProfile = async (req, res, next) => {
    try {
        const validation = validateProfilePayload(req.body);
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
        const validation = validateProfilePayload(req.body);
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

module.exports = {
    createProfile,
    getMyProfile,
    updateMyProfile,
    checkSlug
};
