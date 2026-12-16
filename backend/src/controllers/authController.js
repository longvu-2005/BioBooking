const authService = require("../services/authService");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const OTP_REGEX = /^\d{6}$/;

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

const googleLogin = async (req, res, next) => {
    try {
        const { credential } = req.body || {};

        if (!credential || typeof credential !== "string" || !credential.trim()) {
            return res.status(400).json({
                success: false,
                message: "Google credential token is required."
            });
        }

        const data = await authService.googleLogin({ credential: credential.trim() });

        return res.status(200).json({
            success: true,
            message: "Đăng nhập Google thành công.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const getMe = async (req, res, next) => {
    try {
        const data = await authService.getCurrentUser(req.user.id);

        return res.status(200).json({
            success: true,
            message: "Current user retrieved successfully.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body || {};

        if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                success: false,
                field: "email",
                message: "Email không hợp lệ."
            });
        }

        const data = await authService.forgotPasswordOtp({ email });

        return res.status(200).json({
            success: true,
            message: "Mã OTP khôi phục mật khẩu đã được gửi tới email của bạn.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

const verifyOtp = async (req, res, next) => {
    try {
        const { email, otp } = req.body || {};

        if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                success: false,
                field: "email",
                message: "Email không hợp lệ."
            });
        }

        if (!otp || typeof otp !== "string" || !OTP_REGEX.test(otp.trim())) {
            return res.status(400).json({
                success: false,
                field: "otp",
                message: "Mã OTP phải gồm 6 chữ số."
            });
        }

        await authService.verifyResetOtp({ email, otp });

        return res.status(200).json({
            success: true,
            message: "Mã OTP hợp lệ."
        });
    } catch (error) {
        return next(error);
    }
};

const resetPassword = async (req, res, next) => {
    try {
        const { email, otp, newPassword } = req.body || {};

        if (!email || typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
            return res.status(400).json({
                success: false,
                field: "email",
                message: "Email không hợp lệ."
            });
        }

        if (!otp || typeof otp !== "string" || !OTP_REGEX.test(otp.trim())) {
            return res.status(400).json({
                success: false,
                field: "otp",
                message: "Mã OTP phải gồm 6 chữ số."
            });
        }

        if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                field: "newPassword",
                message: "Mật khẩu mới phải có ít nhất 6 ký tự."
            });
        }

        await authService.resetPasswordWithOtp({ email, otp, newPassword });

        return res.status(200).json({
            success: true,
            message: "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại."
        });
    } catch (error) {
        return next(error);
    }
};

const updateAccount = async (req, res, next) => {
    try {
        const { fullName } = req.body || {};
        if (!fullName || typeof fullName !== "string" || fullName.trim().length === 0 || fullName.trim().length > 150) {
            return res.status(400).json({
                success: false,
                field: "fullName",
                message: "Họ tên phải từ 1 đến 150 ký tự."
            });
        }

        const user = await authService.updateAccountProfile(req.user.id, { fullName });
        return res.status(200).json({
            success: true,
            message: "Cập nhật thông tin tài khoản thành công.",
            data: { user }
        });
    } catch (error) {
        return next(error);
    }
};

const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body || {};
        if (!newPassword || typeof newPassword !== "string" || newPassword.length < 6) {
            return res.status(400).json({
                success: false,
                field: "newPassword",
                message: "Mật khẩu mới phải có ít nhất 6 ký tự."
            });
        }

        const data = await authService.changeAccountPassword(
            req.user.id,
            req.user.sessionVersion,
            { currentPassword, newPassword }
        );
        return res.status(200).json({
            success: true,
            message: "Đổi mật khẩu thành công. Vui lòng đăng nhập lại.",
            data
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    register,
    login,
    googleLogin,
    getMe,
    updateAccount,
    changePassword,
    forgotPassword,
    verifyOtp,
    resetPassword
};
