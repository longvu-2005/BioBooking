import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import "./DashboardLayout.css";

const ROUTE_TITLES = {
    "/dashboard": "Tổng quan",
    "/dashboard/profile": "Quản lý cửa hàng",
    "/dashboard/services": "Dịch vụ",
    "/dashboard/bookings": "Lịch hẹn",
    "/dashboard/availability": "Khung giờ hoạt động",
    "/dashboard/menu": "Thực đơn",
    "/dashboard/tables": "Quản lý bàn",
    "/dashboard/restaurant/settings": "Cài đặt nhà hàng",
    "/dashboard/reservations": "Đặt bàn",
    "/dashboard/website": "Website Builder",
    "/dashboard/settings": "Cài đặt"
};

function DashboardLayout() {
    const location = useLocation();
    const navigate = useNavigate();
    const { logout, activeProfileId } = useAuth();

    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    const pageTitle = ROUTE_TITLES[location.pathname] || "Dashboard";

    const handleLogout = () => {
        logout();
        navigate("/login", { replace: true });
    };

    return (
        <div className={`dash-shell ${isCollapsed ? "is-sidebar-collapsed" : ""}`}>
            <Sidebar
                isCollapsed={isCollapsed}
                isMobileOpen={isMobileOpen}
                onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
                onCloseMobile={() => setIsMobileOpen(false)}
                onLogout={handleLogout}
            />

            <div className="dash-main-col">
                <Header
                    pageTitle={pageTitle}
                    onOpenMobileMenu={() => setIsMobileOpen(true)}
                    onLogout={handleLogout}
                />

                <main className="dash-content">
                    <Outlet key={activeProfileId || "no-profile"} />
                </main>
            </div>
        </div>
    );
}

export default DashboardLayout;
