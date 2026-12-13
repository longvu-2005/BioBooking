import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FcGoogle } from "react-icons/fc";
import { FiAlertCircle, FiEye, FiEyeOff } from "react-icons/fi";
import AuthLayout from "../../components/AuthLayout";
import { useAuth } from "../../hooks/useAuth";
import { googleLoginAccount, loginAccount } from "../../services/authService";
import { EMAIL_REGEX } from "../../utils/validators";
import "./AuthForm.css";

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

function LoginPage() {
    const navigate = useNavigate();
    const { setAuthSession } = useAuth();
    const googleBtnRef = useRef(null);

    const [email, setEmail] = useState(() => localStorage.getItem("rememberedEmail") || "");
    const [password, setPassword] = useState("");
    const [rememberMe, setRememberMe] = useState(() => Boolean(localStorage.getItem("rememberedEmail")));
    const [showPassword, setShowPassword] = useState(false);
    const [fieldErrors, setFieldErrors] = useState({});
    const [generalError, setGeneralError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isGoogleSubmitting, setIsGoogleSubmitting] = useState(false);
    const [isGisReady, setIsGisReady] = useState(false);

    const isBusy = isSubmitting || isGoogleSubmitting;

    const handleGoogleCredential = useCallback(
        async (response) => {
            if (!response?.credential) {
                setGeneralError("Không nhận được mã xác thực từ Google.");
                return;
            }

            setGeneralError("");
            setIsGoogleSubmitting(true);

            try {
                const result = await googleLoginAccount({ credential: response.credential });
                if (result?.data) {
                    setAuthSession({
                        token: result.data.token,
                        user: result.data.user,
                        profile: result.data.profile ?? null
                    });
                }
                navigate(result?.data?.needsProfileSetup ? "/onboarding" : "/dashboard", { replace: true });
            } catch (error) {
                const serverMessage = error.response?.data?.message;
                setGeneralError(serverMessage || "Đăng nhập Google thất bại. Vui lòng thử lại.");
            } finally {
                setIsGoogleSubmitting(false);
            }
        },
        [navigate, setAuthSession]
    );

    useEffect(() => {
        if (!GOOGLE_CLIENT_ID) {
            return undefined;
        }

        let intervalId = null;

        const initGoogle = () => {
            if (!window.google?.accounts?.id || !googleBtnRef.current) {
                return false;
            }

            window.google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                callback: handleGoogleCredential
            });

            googleBtnRef.current.innerHTML = "";
            window.google.accounts.id.renderButton(googleBtnRef.current, {
                type: "standard",
                theme: "outline",
                size: "large",
                width: 380
            });
            setIsGisReady(true);
            return true;
        };

        if (!initGoogle()) {
            intervalId = window.setInterval(() => {
                if (initGoogle()) {
                    window.clearInterval(intervalId);
                }
            }, 250);
        }

        return () => {
            if (intervalId) {
                window.clearInterval(intervalId);
            }
        };
    }, [handleGoogleCredential]);

    const handleEmailChange = (e) => {
        setEmail(e.target.value);
        setFieldErrors((prev) => ({ ...prev, email: "" }));
        setGeneralError("");
    };

    const handlePasswordChange = (e) => {
        setPassword(e.target.value);
        setFieldErrors((prev) => ({ ...prev, password: "" }));
        setGeneralError("");
    };

    const handleFallbackGoogleClick = () => {
        if (!GOOGLE_CLIENT_ID) {
            setGeneralError("VITE_GOOGLE_CLIENT_ID chưa được cấu hình.");
            return;
        }
        setGeneralError("Google Sign-In đang khởi tạo hoặc bị chặn bởi trình duyệt. Vui lòng thử lại.");
    };

    const validateForm = () => {
        const errors = {};
        const trimmedEmail = email.trim();

        if (!trimmedEmail) {
            errors.email = "Vui lòng nhập email.";
        } else if (!EMAIL_REGEX.test(trimmedEmail)) {
            errors.email = "Email không đúng định dạng.";
        }

        if (!password) {
            errors.password = "Vui lòng nhập mật khẩu.";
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

        const trimmedEmail = email.trim();
        setIsSubmitting(true);

        try {
            const result = await loginAccount({
                email: trimmedEmail,
                password
            });

            if (rememberMe) {
                localStorage.setItem("rememberedEmail", trimmedEmail);
            } else {
                localStorage.removeItem("rememberedEmail");
            }

            if (result?.data) {
                setAuthSession({
                    token: result.data.token,
                    user: result.data.user,
                    profile: result.data.profile ?? null
                });
            }

            navigate(result?.data?.needsProfileSetup ? "/onboarding" : "/dashboard", { replace: true });
        } catch (error) {
            const status = error.response?.status;
            const serverMessage = error.response?.data?.message;

            if (status === 401) {
                setGeneralError("Email hoặc mật khẩu không chính xác.");
            } else if (status === 403) {
                setGeneralError("Tài khoản của bạn đã bị vô hiệu hóa.");
            } else {
                setGeneralError(serverMessage || "Không thể kết nối tới máy chủ. Vui lòng thử lại.");
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <AuthLayout>
            <h1 className="auth-title">Chào mừng trở lại</h1>
            <p className="auth-subtitle">
                Đăng nhập để quản lý trang Bio và lịch hẹn của bạn.
            </p>

            <div className="auth-google-wrapper">
                <button
                    type="button"
                    className="auth-google-btn"
                    onClick={handleFallbackGoogleClick}
                    disabled={isBusy}
                >
                    <FcGoogle className="auth-google-btn__icon" />
                    <span>{isGoogleSubmitting ? "Đang xác thực Google..." : "Tiếp tục với Google"}</span>
                </button>
                {GOOGLE_CLIENT_ID && !isBusy && (
                    <div
                        ref={googleBtnRef}
                        className="auth-google-gis-overlay"
                        aria-hidden={!isGisReady}
                    />
                )}
            </div>

            <div className="auth-divider">
                <span>hoặc đăng nhập bằng email</span>
            </div>

            {generalError && (
                <div className="auth-alert auth-alert--error" role="alert">
                    <FiAlertCircle className="auth-alert__icon" />
                    <span>{generalError}</span>
                </div>
            )}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="auth-field">
                    <label htmlFor="login-email" className="auth-label">
                        Email
                    </label>
                    <div className={`auth-input-box ${fieldErrors.email ? "auth-input-box--error" : ""}`}>
                        <input
                            id="login-email"
                            name="email"
                            type="email"
                            className="auth-input"
                            placeholder="ban@example.com"
                            value={email}
                            onChange={handleEmailChange}
                            disabled={isBusy}
                            autoComplete="email"
                        />
                    </div>
                    {fieldErrors.email && <p className="auth-error-text">{fieldErrors.email}</p>}
                </div>

                <div className="auth-field">
                    <label htmlFor="login-password" className="auth-label">
                        Mật khẩu
                    </label>
                    <div className={`auth-input-box ${fieldErrors.password ? "auth-input-box--error" : ""}`}>
                        <input
                            id="login-password"
                            name="password"
                            type={showPassword ? "text" : "password"}
                            className="auth-input"
                            placeholder="Nhập mật khẩu"
                            value={password}
                            onChange={handlePasswordChange}
                            disabled={isBusy}
                            autoComplete="current-password"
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

                <div className="auth-row-between">
                    <label className="auth-checkbox-label">
                        <input
                            type="checkbox"
                            className="auth-checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            disabled={isBusy}
                        />
                        <span>Ghi nhớ</span>
                    </label>

                    <Link to="/forgot-password" className="auth-forgot-link">
                        Quên mật khẩu?
                    </Link>
                </div>

                <button type="submit" className="auth-btn-primary" disabled={isBusy}>
                    {isSubmitting ? "Đang đăng nhập..." : "Đăng Nhập"}
                </button>
            </form>

            <p className="auth-bottom-text">
                Chưa có tài khoản?{" "}
                <Link to="/register" className="auth-bottom-link">
                    Đăng ký
                </Link>
            </p>
        </AuthLayout>
    );
}

export default LoginPage;
