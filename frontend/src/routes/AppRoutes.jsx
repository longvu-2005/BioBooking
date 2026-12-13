import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import ForgotPasswordPage from "../features/auth/ForgotPasswordPage";
import LoginPage from "../features/auth/LoginPage";
import RegisterPage from "../features/auth/RegisterPage";
import ComingSoonPage from "../features/dashboard/ComingSoonPage";
import DashboardPage from "../features/dashboard/DashboardPage";
import OnboardingPage from "../features/onboarding/OnboardingPage";
import ProfileManagementPage from "../features/profile/ProfileManagementPage";
import DashboardLayout from "../layouts/DashboardLayout";
import AdminNoticePage from "../pages/AdminNoticePage";
import NotFoundPage from "../pages/NotFoundPage";
import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";

function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route
                    path="/login"
                    element={
                        <PublicRoute>
                            <LoginPage />
                        </PublicRoute>
                    }
                />
                <Route
                    path="/register"
                    element={
                        <PublicRoute>
                            <RegisterPage />
                        </PublicRoute>
                    }
                />
                <Route
                    path="/forgot-password"
                    element={
                        <PublicRoute>
                            <ForgotPasswordPage />
                        </PublicRoute>
                    }
                />
                <Route
                    path="/onboarding"
                    element={
                        <ProtectedRoute mode="onboarding" ownerOnly>
                            <OnboardingPage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/admin"
                    element={
                        <ProtectedRoute mode="admin">
                            <AdminNoticePage />
                        </ProtectedRoute>
                    }
                />
                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute mode="dashboard" ownerOnly>
                            <DashboardLayout />
                        </ProtectedRoute>
                    }
                >
                    <Route index element={<DashboardPage />} />
                    <Route path="profile" element={<ProfileManagementPage />} />
                    <Route
                        path="services"
                        element={
                            <ComingSoonPage
                                title="Quản lý dịch vụ"
                                description="Tính năng thêm, sửa, ẩn/hiện danh sách dịch vụ và bảng giá cho tiệm đang được phát triển."
                            />
                        }
                    />
                    <Route
                        path="bookings"
                        element={
                            <ComingSoonPage
                                title="Quản lý lịch hẹn"
                                description="Tính năng xem chi tiết, xác nhận hoặc hủy lịch hẹn của khách hàng đang được phát triển."
                            />
                        }
                    />
                    <Route
                        path="availability"
                        element={
                            <ComingSoonPage
                                title="Khung giờ hoạt động"
                                description="Tính năng thiết lập giờ mở cửa, ngày nghỉ và khoảng thời gian nhận lịch đang được phát triển."
                            />
                        }
                    />
                    <Route
                        path="settings"
                        element={
                            <ComingSoonPage
                                title="Cài đặt tài khoản"
                                description="Tính năng cài đặt bảo mật, đổi mật khẩu và tùy chỉnh nâng cao đang được phát triển."
                            />
                        }
                    />
                </Route>
                <Route path="*" element={<NotFoundPage />} />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;
