import { Link } from "react-router-dom";
import BrandLogo from "../components/BrandLogo";

function NotFoundPage() {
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
                    maxWidth: "440px",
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
                <h1 style={{ margin: "0 0 8px", fontSize: "24px", color: "var(--color-text-heading)" }}>
                    404 - Không tìm thấy trang
                </h1>
                <p style={{ margin: "0 0 20px", fontSize: "14px", color: "var(--color-text-muted)" }}>
                    Đường dẫn bạn truy cập không tồn tại hoặc chưa được triển khai.
                </p>
                <Link
                    to="/register"
                    style={{
                        display: "inline-block",
                        padding: "12px 20px",
                        borderRadius: "var(--radius-md)",
                        background: "var(--gradient-primary)",
                        color: "#ffffff",
                        fontWeight: 600,
                        textDecoration: "none"
                    }}
                >
                    Quay lại trang Đăng ký
                </Link>
            </div>
        </div>
    );
}

export default NotFoundPage;
