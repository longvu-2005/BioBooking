const authService = require("../services/authService");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const register = async (req, res, next) => {
    try {
        const { shopName, slug, email, password } = req.body || {};

        if (!shopName || typeof shopName !== "string" || shopName.trim().length === 0) {
            return res.status(400).json({
                success: false,
                field: "shopName",
                message: "Tên tiệm là bắt buộc."
            });
        }

        if (shopName.trim().length > 200) {
            return res.status(400).json({
                success: false,
                field: "shopName",
                message: "Tên tiệm không được vượt quá 200 ký tự."
            });
        }

        if (!slug || typeof slug !== "string" || slug.trim().length === 0) {
            return res.status(400).json({
                success: false,
                field: "slug",
                message: "Liên kết tùy chỉnh là bắt buộc."
            });
        }

        const normalizedSlug = slug.trim().toLowerCase();
        if (normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
            return res.status(400).json({
                success: false,
                field: "slug",
                message: "Slug chỉ được chứa chữ thường, số và dấu gạch ngang (ví dụ: lan-nail-spa)."
            });
        }

        if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                success: false,
                field: "email",
                message: "Email không hợp lệ."
            });
        }

        if (email.trim().length > 255) {
            return res.status(400).json({
                success: false,
                field: "email",
                message: "Email không được vượt quá 255 ký tự."
            });
        }

        if (!password || typeof password !== "string" || password.length < 6) {
            return res.status(400).json({
                success: false,
                field: "password",
                message: "Mật khẩu phải có ít nhất 6 ký tự."
            });
        }

        const data = await authService.register({
            shopName,
            slug: normalizedSlug,
            email,
            password
        });

        return res.status(201).json({
            success: true,
            message: "Đăng ký tài khoản thành công.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const login = async (req, res, next) => {
    try {
        const { email, password } = req.body || {};

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "email and password are required."
            });
        }

        if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                success: false,
                message: "Invalid email format."
            });
        }

        const data = await authService.login({ email, password });

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const getMe = async (req, res, next) => {
    try {
        const user = await authService.getCurrentUser(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Current user retrieved successfully.",
            data: { user }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    register,
    login,
    getMe
};
