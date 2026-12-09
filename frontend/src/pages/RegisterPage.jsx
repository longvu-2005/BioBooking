import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    FiEye,
    FiEyeOff,
    FiLink,
    FiLock,
    FiMail,
    FiShoppingBag,
    FiAlertCircle
} from "react-icons/fi";
import { registerAccount } from "../services/authService";
import "./RegisterPage.css";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const toSlugSuggestion = (text) => {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 100);
};

function RegisterPage() {
    const navigate = useNavigate();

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

            if (result?.data?.token) {
                localStorage.setItem("token", result.data.token);
            }
            if (result?.data?.user) {
                localStorage.setItem("user", JSON.stringify(result.data.user));
            }
            if (result?.data?.profile) {
                localStorage.setItem("profile", JSON.stringify(result.data.profile));
            }

            navigate("/dashboard", { replace: true });
        } catch (error) {
            const status = error.response?.status;
            const resData = error.response?.data;
            const message = resData?.message || "Không thể kết nối tới máy chủ. Vui lòng thử lại.";
            const field = resData?.field;

            if (field && ["shopName", "slug", "email", "password"].includes(field)) {
                setFieldErrors((prev) => ({ ...prev, [field]: message }));
            } else if (status === 409) {
                setGeneralError(message);
            } else {
                setGeneralError(message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="register-page">
            <div className="register-bg-glow register-bg-glow--top" aria-hidden="true" />
            <div className="register-bg-glow register-bg-glow--bottom" aria-hidden="true" />

            <main className="register-container">
                <section className="register-card" aria-labelledby="register-title">
                    <header className="register-header">
                        <div className="register-brand">
                            <span className="register-brand-badge">LB</span>
                            <span className="register-brand-name">LongBio</span>
                        </div>
                        <h1 id="register-title" className="register-title">
                            Tạo tài khoản tiệm của bạn
                        </h1>
                        <p className="register-subtitle">
                            Thiết lập trang Bio và nhận lịch hẹn trực tuyến chỉ trong 1 phút.
                        </p>
                    </header>

                    {generalError && (
                        <div className="register-alert" role="alert">
                            <FiAlertCircle className="register-alert-icon" />
                            <span>{generalError}</span>
                        </div>
                    )}

                    <form className="register-form" onSubmit={handleSubmit} noValidate>
                        <div className="form-group">
                            <label htmlFor="shopName" className="form-label">
                                Tên tiệm
                            </label>
                            <div className={`input-wrapper ${fieldErrors.shopName ? "input-wrapper--error" : ""}`}>
                                <FiShoppingBag className="input-icon" />
                                <input
                                    id="shopName"
                                    name="shopName"
                                    type="text"
                                    className="form-input"
                                    placeholder="Ví dụ: Lan Nail & Spa"
                                    value={formData.shopName}
                                    onChange={handleShopNameChange}
                                    disabled={isSubmitting}
                                    autoComplete="organization"
                                />
                            </div>
                            {fieldErrors.shopName && (
                                <p className="form-error">{fieldErrors.shopName}</p>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="slug" className="form-label">
                                Liên kết tùy chỉnh
                            </label>
                            <div className={`input-wrapper input-wrapper--slug ${fieldErrors.slug ? "input-wrapper--error" : ""}`}>
                                <FiLink className="input-icon" />
                                <span className="slug-prefix">longbio.vn/</span>
                                <input
                                    id="slug"
                                    name="slug"
                                    type="text"
                                    className="form-input form-input--slug"
                                    placeholder="ten-tiem"
                                    value={formData.slug}
                                    onChange={handleSlugChange}
                                    disabled={isSubmitting}
                                    autoCapitalize="none"
                                    autoCorrect="off"
                                    spellCheck={false}
                                />
                            </div>
                            {fieldErrors.slug ? (
                                <p className="form-error">{fieldErrors.slug}</p>
                            ) : (
                                <p className="form-hint">Chỉ gồm chữ thường, số và dấu gạch ngang (-).</p>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="email" className="form-label">
                                Email
                            </label>
                            <div className={`input-wrapper ${fieldErrors.email ? "input-wrapper--error" : ""}`}>
                                <FiMail className="input-icon" />
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    className="form-input"
                                    placeholder="ban@longbio.vn"
                                    value={formData.email}
                                    onChange={handleInputChange("email")}
                                    disabled={isSubmitting}
                                    autoComplete="email"
                                />
                            </div>
                            {fieldErrors.email && (
                                <p className="form-error">{fieldErrors.email}</p>
                            )}
                        </div>

                        <div className="form-group">
                            <label htmlFor="password" className="form-label">
                                Mật khẩu
                            </label>
                            <div className={`input-wrapper ${fieldErrors.password ? "input-wrapper--error" : ""}`}>
                                <FiLock className="input-icon" />
                                <input
                                    id="password"
                                    name="password"
                                    type={showPassword ? "text" : "password"}
                                    className="form-input"
                                    placeholder="Tối thiểu 6 ký tự"
                                    value={formData.password}
                                    onChange={handleInputChange("password")}
                                    disabled={isSubmitting}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                                    tabIndex={-1}
                                >
                                    {showPassword ? <FiEyeOff /> : <FiEye />}
                                </button>
                            </div>
                            {fieldErrors.password && (
                                <p className="form-error">{fieldErrors.password}</p>
                            )}
                        </div>

                        <button
                            type="submit"
                            className="submit-button"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? "Đang tạo tài khoản..." : "Tạo Tài Khoản Ngay"}
                        </button>
                    </form>

                    <footer className="register-footer">
                        <span>Đã có tài khoản? </span>
                        <Link to="/login" className="login-link">
                            Đăng nhập
                        </Link>
                    </footer>
                </section>
            </main>
        </div>
    );
}

export default RegisterPage;
