import { Navigate } from "react-router-dom";

function DashboardPlaceholder() {
    const token = localStorage.getItem("token");
    if (!token) {
        return <Navigate to="/register" replace />;
    }

    const user = JSON.parse(localStorage.getItem("user") || "null");
    const profile = JSON.parse(localStorage.getItem("profile") || "null");

    return (
        <div
            style={{
                minHeight: "100svh",
                backgroundColor: "#ffffff",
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
                    border: "1px solid #ede9fe",
                    borderRadius: "20px",
                    padding: "32px 24px",
                    textAlign: "center",
                    boxShadow: "0 18px 40px -15px rgba(124, 58, 237, 0.16)"
                }}
            >
                <h1 style={{ margin: "0 0 8px", fontSize: "22px", color: "#1f1638" }}>
                    Đăng ký thành công!
                </h1>
                <p style={{ margin: "0 0 16px", fontSize: "14px", color: "#6b7280" }}>
                    Tài khoản và trang Bio của bạn đã được khởi tạo.
                </p>
                {profile && (
                    <div
                        style={{
                            backgroundColor: "#f5f3ff",
                            borderRadius: "12px",
                            padding: "14px",
                            fontSize: "14px",
                            color: "#4c1d95",
                            textAlign: "left"
                        }}
                    >
                        <div><strong>Tên tiệm:</strong> {profile.shopName}</div>
                        <div><strong>Liên kết:</strong> longbio.vn/{profile.slug}</div>
                        {user?.email && <div><strong>Email:</strong> {user.email}</div>}
                    </div>
                )}
            </div>
        </div>
    );
}

export default DashboardPlaceholder;
