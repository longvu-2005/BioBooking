import { useNavigate } from "react-router-dom";
import BrandLogo from "../../components/BrandLogo";
import { useAuth } from "../../hooks/useAuth";

function DashboardPage() {
    const navigate = useNavigate();
    const { user, profile, logout } = useAuth();

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <div
            style={{
                minHeight: "100svh",
                backgroundColor: "var(--color-bg)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "24px 16px"
            }}
        >
            <div
                style={{
                    width: "100%",
                    maxWidth: "480px",
                    border: "1px solid var(--color-border-soft)",
                    borderRadius: "var(--radius-lg)",
                    padding: "32px 24px",
                    textAlign: "center",
                    boxShadow: "var(--shadow-card)"
                }}
            >
                <div style={{ marginBottom: "16px" }}>
                    <BrandLogo />
                </div>
                <h1 style={{ margin: "0 0 8px", fontSize: "22px", color: "var(--color-text-heading)" }}>
                    Xin chào{user?.fullName ? `, ${user.fullName}` : ""}!
                </h1>
                <p style={{ margin: "0 0 16px", fontSize: "14px", color: "var(--color-text-muted)" }}>
                    Phiên đăng nhập của bạn đang hoạt động.
                </p>

                <div
                    style={{
                        backgroundColor: "var(--color-primary-soft)",
                        borderRadius: "var(--radius-md)",
                        padding: "14px",
                        fontSize: "14px",
                        color: "#4c1d95",
                        textAlign: "left",
                        marginBottom: "20px"
                    }}
                >
                    {user?.email && <div><strong>Email:</strong> {user.email}</div>}
                    {user?.role && <div><strong>Vai trò:</strong> {user.role}</div>}
                    {profile?.slug ? (
                        <div><strong>Liên kết:</strong> longbio.vn/{profile.slug}</div>
                    ) : (
                        <div style={{ marginTop: "6px", color: "#6d28d9" }}>
                            <strong>Trạng thái hồ sơ:</strong> Chưa tạo trang Bio tiệm (cần hoàn thiện Tên tiệm &amp; Slug ở bước tiếp theo).
                        </div>
                    )}
                </div>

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

export default DashboardPage;
