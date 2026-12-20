import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AdminDashboardPage from "../features/admin/AdminDashboardPage";
import ForgotPasswordPage from "../features/auth/ForgotPasswordPage";
import LoginPage from "../features/auth/LoginPage";
import RegisterPage from "../features/auth/RegisterPage";
import AvailabilityPage from "../features/availability/AvailabilityPage";
import BookingsPage from "../features/bookings/BookingsPage";
import DashboardPage from "../features/dashboard/DashboardPage";
import OnboardingPage from "../features/onboarding/OnboardingPage";
import ProfileManagementPage from "../features/profile/ProfileManagementPage";
import PublicBioPage from "../features/public/PublicBioPage";
import PublicWebsitePage from "../features/public/PublicWebsitePage";
import ServicesPage from "../features/services/ServicesPage";
import SettingsPage from "../features/settings/SettingsPage";
import WebsitePagesPage from "../features/website/WebsitePagesPage";
import WebsiteBuilderPage from "../features/website/builder/WebsiteBuilderPage";
import DashboardLayout from "../layouts/DashboardLayout";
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
                            <AdminDashboardPage />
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
                    <Route path="services" element={<ServicesPage />} />
                    <Route path="bookings" element={<BookingsPage />} />
                    <Route path="availability" element={<AvailabilityPage />} />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="website" element={<WebsitePagesPage />} />
                    <Route path="website/pages" element={<WebsitePagesPage />} />
                </Route>
                <Route
                    path="/dashboard/website/builder/:pageId"
                    element={
                        <ProtectedRoute mode="dashboard" ownerOnly>
                            <WebsiteBuilderPage />
                        </ProtectedRoute>
                    }
                />
                <Route path="/public/:slug" element={<PublicBioPage />} />
                <Route path="/public/:slug/:pageSlug" element={<PublicWebsitePage />} />
                <Route path="*" element={<NotFoundPage />} />
            </Routes>
        </BrowserRouter>
    );
}

export default AppRoutes;
