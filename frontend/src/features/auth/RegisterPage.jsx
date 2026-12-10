import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiAlertCircle, FiEye, FiEyeOff } from "react-icons/fi";
import AuthLayout from "../../components/AuthLayout";
import { useAuth } from "../../hooks/useAuth";
import { registerAccount } from "../../services/authService";
import { EMAIL_REGEX, SLUG_REGEX, toSlugSuggestion } from "../../utils/validators";
import "./AuthForm.css";

function RegisterPage() {
    const navigate = useNavigate();
    const { setAuthSession } = useAuth();

    const [formData, setFormData] = useState({
        shopName: "",
        slug: "",
        email: "",
        password: ""
    });
    const [isSlugEdited, setIsSlugEdited] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [generalError, setGeneralError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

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

    const handleInputChange = (field) => (e) => {
        const value = e.target.value;
        setFormData((prev) => ({ ...prev, [field]: value }));
        setFieldErrors((prev) => ({ ...prev, [field]: "" }));
        setGeneralError("");
    };

    const validateForm = () => {
        const errors = {};
        const trimmedShopName = formData.shopName.trim();
        const normalizedSlug = formData.slug.trim().toLowerCase();
        const trimmedEmail = formData.email.trim();

        if (!trimmedShopName) {
            errors.shopName = "Vui lòng nhập tên tiệm.";
        } else if (trimmedShopName.length > 200) {
            errors.shopName = "Tên tiệm không được vượt quá 200 ký tự.";
        }

        if (!normalizedSlug) {
            errors.slug = "Vui lòng nhập liên kết tùy chỉnh.";
        } else if (normalizedSlug.length > 100 || !SLUG_REGEX.test(normalizedSlug)) {
            errors.slug = "Chỉ dùng chữ thường, số và dấu gạch ngang (vd: lan-nail-spa).";
        }

        if (!trimmedEmail) {
            errors.email = "Vui lòng nhập email.";
        } else if (!EMAIL_REGEX.test(trimmedEmail)) {
            errors.email = "Email không đúng định dạng.";
        }

        if (!formData.password) {
            errors.password = "Vui lòng nhập mật khẩu.";
        } else if (formData.password.length < 6) {
            errors.password = "Mật khẩu phải có ít nhất 6 ký tự.";
        }

        return errors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setGeneralError("");

        const errors = validateForm();
        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setIsSubmitting(true);
        try {
            const result = await registerAccount({
                shopName: formData.shopName.trim(),
                slug: formData.slug.trim().toLowerCase(),
                email: formData.email.trim(),
                password: formData.password
            });

            if (result?.data) {
                setAuthSession({
                    token: result.data.token,
                    user: result.data.user,
                    profile: result.data.profile
                });
            }

            navigate("/dashboard", { replace: true });
        } catch (error) {
            const resData = error.response?.data;
            const message = resData?.message || "Không thể kết nối tới máy chủ. Vui lòng thử lại.";
            const field = resData?.field;

            if (field && ["shopName", "slug", "email", "password"].includes(field)) {
                setFieldErrors((prev) => ({ ...prev, [field]: message }));
            } else {
                setGeneralError(message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout>
            <h1 className="auth-title">Tạo trang Bio miễn phí</h1>
            <p className="auth-subtitle">
                Tạo trang đặt lịch mang dấu ấn riêng cho tiệm của bạn.
            </p>

            {generalError && (
                <div className="auth-alert auth-alert--error" role="alert">
                    <FiAlertCircle className="auth-alert__icon" />
                    <span>{generalError}</span>
                </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="auth-field">
                    <label htmlFor="shopName" className="auth-label">
                        Tên tiệm
                    </label>
                    <div className={`auth-input-box ${fieldErrors.shopName ? "auth-input-box--error" : ""}`}>
                        <input
                            id="shopName"
                            name="shopName"
                            type="text"
                            className="auth-input"
                            placeholder="Ví dụ: Tiệm của bạn"
                            value={formData.shopName}
                            onChange={handleShopNameChange}
                            disabled={isSubmitting}
                            autoComplete="organization"
                        />
                    </div>
                    {fieldErrors.shopName && <p className="auth-error-text">{fieldErrors.shopName}</p>}
                </div>

                <div className="auth-field">
                    <label htmlFor="slug" className="auth-label">
                        Liên kết tùy chỉnh
                    </label>
                    <div className={`auth-input-box ${fieldErrors.slug ? "auth-input-box--error" : ""}`}>
                        <span className="auth-slug-prefix">longbio.vn/</span>
                        <input
                            id="slug"
                            name="slug"
                            type="text"
                            className="auth-input"
                            placeholder="ten-tiem"
                            value={formData.slug}
                            onChange={handleSlugChange}
                            disabled={isSubmitting}
                            autoCapitalize="none"
                            autoCorrect="off"
                            spellCheck={false}
                        />
                    </div>
                    {fieldErrors.slug && <p className="auth-error-text">{fieldErrors.slug}</p>}
                </div>

                <div className="auth-field">
                    <label htmlFor="email" className="auth-label">
                        Email
                    </label>
                    <div className={`auth-input-box ${fieldErrors.email ? "auth-input-box--error" : ""}`}>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            className="auth-input"
                            placeholder="ban@example.com"
                            value={formData.email}
                            onChange={handleInputChange("email")}
                            disabled={isSubmitting}
                            autoComplete="email"
                        />
                    </div>
                    {fieldErrors.email && <p className="auth-error-text">{fieldErrors.email}</p>}
                </div>

                <div className="auth-field">
                    <label htmlFor="password" className="auth-label">
                        Mật khẩu
                    </label>
                    <div className={`auth-input-box ${fieldErrors.password ? "auth-input-box--error" : ""}`}>
                        <input
                            id="password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            className="auth-input"
                            placeholder="Tạo mật khẩu"
                            value={formData.password}
                            onChange={handleInputChange("password")}
                            disabled={isSubmitting}
                            autoComplete="new-password"
                        />
                        <button
                            type="button"
                            className="auth-eye-btn"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                            tabIndex={-1}
                        >
                            {showPassword ? <FiEyeOff /> : <FiEye />}
                        </button>
                    </div>
                    {fieldErrors.password && <p className="auth-error-text">{fieldErrors.password}</p>}
                </div>

                <button type="submit" className="auth-btn-primary" disabled={isSubmitting}>
                    {isSubmitting ? "Đang tạo tài khoản..." : "Tạo Tài Khoản Ngay"}
                </button>
            </form>

            <p className="auth-bottom-text">
                Đã có tài khoản?{" "}
                <Link to="/login" className="auth-bottom-link">
                    Đăng nhập
                </Link>
            </p>
        </AuthLayout>
    );
}

export default RegisterPage;
