import { useNavigate } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";
import { useAuth } from "../hooks/useAuth";

function AdminNoticePage() {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <div
            style={{
                minHeight: "100svh",
                background: "linear-gradient(135deg, #f3eeff 0%, #f9f7ff 52%, #ede5ff 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px 16px"
            }}
        >
            <div
                style={{
                    width: "100%",
                    maxWidth: "460px",
                    background: "rgba(255, 255, 255, 0.85)",
                    backdropFilter: "blur(18px)",
                    border: "1px solid rgba(255, 255, 255, 0.9)",
                    borderRadius: "22px",
                    padding: "32px 24px",
                    textAlign: "center",
                    boxShadow: "0 20px 45px -15px rgba(124, 58, 237, 0.16)"
                }}
            >
                <div style={{ marginBottom: "16px" }}>
                    <BrandLogo />
                </div>
                <h1 style={{ margin: "0 0 8px", fontSize: "22px", color: "#0f172a" }}>
                    Tài khoản Quản trị viên (Admin)
                </h1>
                <p style={{ margin: "0 0 20px", fontSize: "14px", color: "#64748b", lineHeight: 1.5 }}>
                    Khu vực Owner Dashboard chỉ dành cho tài khoản chủ tiệm (Owner).
                    {user?.email ? ` Bạn đang đăng nhập với ${user.email}.` : ""}
                </p>
                <button
                    type="button"
                    onClick={handleLogout}
                    style={{
                        width: "100%",
                        height: "44px",
                        border: "1px solid #e2e8f0",
                        borderRadius: "10px",
                        backgroundColor: "#ffffff",
                        color: "#dc2626",
                        fontSize: "14px",
                        fontWeight: 600,
                        cursor: "pointer"
                    }}
                >
                    Đăng xuất
                </button>
            </div>
        </div>
    );
}

export default AdminNoticePage;
