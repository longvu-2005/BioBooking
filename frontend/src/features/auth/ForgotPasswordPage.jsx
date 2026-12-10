import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
    FiAlertCircle,
    FiArrowLeft,
    FiCheckCircle,
    FiEye,
    FiEyeOff
} from "react-icons/fi";
import AuthLayout from "../../components/AuthLayout";
import {
    requestPasswordResetOtp,
    resetPasswordWithOtp
} from "../../services/authService";
import { EMAIL_REGEX } from "../../utils/validators";
import "./AuthForm.css";

const OTP_REGEX = /^\d{6}$/;

function ForgotPasswordPage() {
    const navigate = useNavigate();

    const [step, setStep] = useState("email");
    const [email, setEmail] = useState("");
    const [otp, setOtp] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const [fieldErrors, setFieldErrors] = useState({});
    const [generalError, setGeneralError] = useState("");
    const [infoMessage, setInfoMessage] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const clearMessages = () => {
        setGeneralError("");
        setInfoMessage("");
    };

    const handleSendOtp = async (e) => {
        e.preventDefault();
        clearMessages();

        const trimmedEmail = email.trim();
        if (!trimmedEmail) {
            setFieldErrors({ email: "Vui lòng nhập email đã đăng ký." });
            return;
        }
        if (!EMAIL_REGEX.test(trimmedEmail)) {
            setFieldErrors({ email: "Email không đúng định dạng." });
            return;
        }

        setFieldErrors({});
        setIsSubmitting(true);
        try {
            const result = await requestPasswordResetOtp({ email: trimmedEmail });
            setInfoMessage(result?.message || "Mã OTP đã được gửi tới email của bạn.");
            setStep("reset");
        } catch (error) {
            const message =
                error.response?.data?.message || "Không thể gửi mã OTP. Vui lòng thử lại.";
            const field = error.response?.data?.field;
            if (field === "email") {
                setFieldErrors({ email: message });
            } else {
                setGeneralError(message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResendOtp = async () => {
        clearMessages();
        setIsSubmitting(true);
        try {
            const result = await requestPasswordResetOtp({ email: email.trim() });
            setInfoMessage(result?.message || "Mã OTP mới đã được gửi tới email của bạn.");
        } catch (error) {
            setGeneralError(
                error.response?.data?.message || "Không thể gửi lại mã OTP. Vui lòng thử lại."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResetPassword = async (e) => {
        e.preventDefault();
        clearMessages();

        const errors = {};
        const trimmedOtp = otp.trim();

        if (!OTP_REGEX.test(trimmedOtp)) {
            errors.otp = "Mã OTP phải gồm 6 chữ số.";
        }

        if (!newPassword || newPassword.length < 6) {
            errors.newPassword = "Mật khẩu mới phải có ít nhất 6 ký tự.";
        }

        if (confirmPassword !== newPassword) {
            errors.confirmPassword = "Xác nhận mật khẩu không khớp.";
        }

        if (Object.keys(errors).length > 0) {
            setFieldErrors(errors);
            return;
        }

        setFieldErrors({});
        setIsSubmitting(true);
        try {
            const result = await resetPasswordWithOtp({
                email: email.trim(),
                otp: trimmedOtp,
                newPassword
            });
            setInfoMessage(result?.message || "Đặt lại mật khẩu thành công.");
            setStep("success");
        } catch (error) {
            const resData = error.response?.data;
            const message = resData?.message || "Không thể đặt lại mật khẩu. Vui lòng thử lại.";
            const field = resData?.field;
            if (field && ["otp", "newPassword"].includes(field)) {
                setFieldErrors({ [field]: message });
            } else {
                setGeneralError(message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout>
            {step === "email" && (
                <>
                    <Link to="/login" className="auth-back-link">
                        <FiArrowLeft />
                        <span>Quay lại đăng nhập</span>
                    </Link>

                    <h1 className="auth-title">Khôi phục mật khẩu</h1>
                    <p className="auth-subtitle">
                        Nhập email đã đăng ký để nhận mã OTP đặt lại mật khẩu.
                    </p>

                    {generalError && (
                        <div className="auth-alert auth-alert--error" role="alert">
                            <FiAlertCircle className="auth-alert__icon" />
                            <span>{generalError}</span>
                        </div>
                    )}

                    <form className="auth-form" onSubmit={handleSendOtp} noValidate>
                        <div className="auth-field">
                            <label htmlFor="forgot-email" className="auth-label">
                                Email
                            </label>
                            <div className={`auth-input-box ${fieldErrors.email ? "auth-input-box--error" : ""}`}>
                                <input
                                    id="forgot-email"
                                    name="email"
                                    type="email"
                                    className="auth-input"
                                    placeholder="ban@example.com"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        setFieldErrors((prev) => ({ ...prev, email: "" }));
                                        clearMessages();
                                    }}
                                    disabled={isSubmitting}
                                    autoComplete="email"
                                />
                            </div>
                            {fieldErrors.email && <p className="auth-error-text">{fieldErrors.email}</p>}
                        </div>

                        <button type="submit" className="auth-btn-primary" disabled={isSubmitting}>
                            {isSubmitting ? "Đang gửi mã OTP..." : "Gửi Mã OTP"}
                        </button>
                    </form>
                </>
            )}

            {step === "reset" && (
                <>
                    <button
                        type="button"
                        className="auth-back-link"
                        style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                        onClick={() => {
                            setStep("email");
                            setFieldErrors({});
                            clearMessages();
                        }}
                    >
                        <FiArrowLeft />
                        <span>Đổi email khác</span>
                    </button>

                    <h1 className="auth-title">Nhập mã OTP</h1>
                    <p className="auth-subtitle">
                        Nhập mã OTP 6 chữ số đã gửi tới <strong>{email.trim()}</strong> và mật khẩu mới.
                    </p>

                    {generalError && (
                        <div className="auth-alert auth-alert--error" role="alert">
                            <FiAlertCircle className="auth-alert__icon" />
                            <span>{generalError}</span>
                        </div>
                    )}

                    {infoMessage && (
                        <div className="auth-alert auth-alert--success" role="status">
                            <FiCheckCircle className="auth-alert__icon" />
                            <span>{infoMessage}</span>
                        </div>
                    )}

                    <form className="auth-form" onSubmit={handleResetPassword} noValidate>
                        <div className="auth-field">
                            <label htmlFor="reset-otp" className="auth-label">
                                Mã OTP (6 chữ số)
                            </label>
                            <div className={`auth-input-box ${fieldErrors.otp ? "auth-input-box--error" : ""}`}>
                                <input
                                    id="reset-otp"
                                    name="otp"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    className="auth-input"
                                    placeholder="Nhập 6 chữ số"
                                    value={otp}
                                    onChange={(e) => {
                                        setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                                        setFieldErrors((prev) => ({ ...prev, otp: "" }));
                                        clearMessages();
                                    }}
                                    disabled={isSubmitting}
                                />
                            </div>
                            {fieldErrors.otp && <p className="auth-error-text">{fieldErrors.otp}</p>}
                        </div>

                        <div className="auth-field">
                            <label htmlFor="reset-new-password" className="auth-label">
                                Mật khẩu mới
                            </label>
                            <div className={`auth-input-box ${fieldErrors.newPassword ? "auth-input-box--error" : ""}`}>
                                <input
                                    id="reset-new-password"
                                    name="newPassword"
                                    type={showNewPassword ? "text" : "password"}
                                    className="auth-input"
                                    placeholder="Tối thiểu 6 ký tự"
                                    value={newPassword}
                                    onChange={(e) => {
                                        setNewPassword(e.target.value);
                                        setFieldErrors((prev) => ({ ...prev, newPassword: "" }));
                                        clearMessages();
                                    }}
                                    disabled={isSubmitting}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="auth-eye-btn"
                                    onClick={() => setShowNewPassword((prev) => !prev)}
                                    aria-label={showNewPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                                    tabIndex={-1}
                                >
                                    {showNewPassword ? <FiEyeOff /> : <FiEye />}
                                </button>
                            </div>
                            {fieldErrors.newPassword && (
                                <p className="auth-error-text">{fieldErrors.newPassword}</p>
                            )}
                        </div>

                        <div className="auth-field">
                            <label htmlFor="reset-confirm-password" className="auth-label">
                                Xác nhận mật khẩu mới
                            </label>
                            <div
                                className={`auth-input-box ${fieldErrors.confirmPassword ? "auth-input-box--error" : ""}`}
                            >
                                <input
                                    id="reset-confirm-password"
                                    name="confirmPassword"
                                    type={showConfirmPassword ? "text" : "password"}
                                    className="auth-input"
                                    placeholder="Nhập lại mật khẩu mới"
                                    value={confirmPassword}
                                    onChange={(e) => {
                                        setConfirmPassword(e.target.value);
                                        setFieldErrors((prev) => ({ ...prev, confirmPassword: "" }));
                                        clearMessages();
                                    }}
                                    disabled={isSubmitting}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    className="auth-eye-btn"
                                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                                    aria-label={showConfirmPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                                    tabIndex={-1}
                                >
                                    {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                                </button>
                            </div>
                            {fieldErrors.confirmPassword && (
                                <p className="auth-error-text">{fieldErrors.confirmPassword}</p>
                            )}
                        </div>

                        <button type="submit" className="auth-btn-primary" disabled={isSubmitting}>
                            {isSubmitting ? "Đang cập nhật..." : "Đặt Lại Mật Khẩu"}
                        </button>
                    </form>

                    <p className="auth-bottom-text">
                        Chưa nhận được mã?{" "}
                        <button
                            type="button"
                            className="auth-bottom-link"
                            style={{ border: "none", background: "transparent", padding: 0, cursor: "pointer" }}
                            onClick={handleResendOtp}
                            disabled={isSubmitting}
                        >
                            Gửi lại OTP
                        </button>
                    </p>
                </>
            )}

            {step === "success" && (
                <>
                    <h1 className="auth-title">Khôi phục thành công</h1>
                    <p className="auth-subtitle">
                        Mật khẩu của bạn đã được cập nhật. Bạn có thể đăng nhập bằng mật khẩu mới ngay bây giờ.
                    </p>

                    {infoMessage && (
                        <div className="auth-alert auth-alert--success" role="status">
                            <FiCheckCircle className="auth-alert__icon" />
                            <span>{infoMessage}</span>
                        </div>
                    )}

                    <button
                        type="button"
                        className="auth-btn-primary"
                        onClick={() => navigate("/login", { replace: true })}
                    >
                        Đăng Nhập Ngay
                    </button>
                </>
            )}
        </AuthLayout>
    );
}

export default ForgotPasswordPage;
