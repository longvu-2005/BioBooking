import { BrowserRouter, Route, Routes } from "react-router-dom";
import AdminDashboardPage from "../features/admin/AdminDashboardPage";
import ForgotPasswordPage from "../features/auth/ForgotPasswordPage";
import LoginPage from "../features/auth/LoginPage";
import RegisterPage from "../features/auth/RegisterPage";
import AvailabilityPage from "../features/availability/AvailabilityPage";
import BookingsPage from "../features/bookings/BookingsPage";
import DashboardPage from "../features/dashboard/DashboardPage";
import HomePage from "../features/home/HomePage";
import MenuManagementPage from "../features/menu/MenuManagementPage";
import RestaurantSettingsPage from "../features/restaurant/RestaurantSettingsPage";
import RestaurantTableManagementPage from "../features/restaurant/RestaurantTableManagementPage";
import RestaurantReservationManagementPage from "../features/restaurant/RestaurantReservationManagementPage";
import OnboardingPage from "../features/onboarding/OnboardingPage";
import GalleryManagementPage from "../features/profile/GalleryManagementPage";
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
import ModuleProtectedRoute from "./ModuleProtectedRoute";
import PublicRoute from "./PublicRoute";
import { useAuth } from "../hooks/useAuth";

function KeyedWebsiteBuilder() {
    const { activeProfileId } = useAuth();
    return <WebsiteBuilderPage key={activeProfileId || "no-profile"} />;
}

function KeyedGalleryManagement() {
    const { activeProfileId } = useAuth();
    return <GalleryManagementPage key={activeProfileId || "no-profile"} />;
}

function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>
                <Route
                    path="/"
                    element={
                        <PublicRoute>
                            <HomePage />
                        </PublicRoute>
                    }
                />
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
                    <Route path="gallery" element={<KeyedGalleryManagement />} />
                    <Route path="services" element={<ServicesPage />} />
                    <Route path="bookings" element={<BookingsPage />} />
                    <Route path="availability" element={<AvailabilityPage />} />
                    <Route
                        path="menu"
                        element={
                            <ModuleProtectedRoute requiredModule="menu_catalog">
                                <MenuManagementPage />
                            </ModuleProtectedRoute>
                        }
                    />
                    <Route
                        path="tables"
                        element={
                            <ModuleProtectedRoute requiredModule="table_reservation">
                                <RestaurantTableManagementPage />
                            </ModuleProtectedRoute>
                        }
                    />
                    <Route
                        path="restaurant/settings"
                        element={
                            <ModuleProtectedRoute requiredModule="table_reservation">
                                <RestaurantSettingsPage />
                            </ModuleProtectedRoute>
                        }
                    />
                    <Route
                        path="reservations"
                        element={
                            <ModuleProtectedRoute requiredModule="table_reservation">
                                <RestaurantReservationManagementPage />
                            </ModuleProtectedRoute>
                        }
                    />
                    <Route path="settings" element={<SettingsPage />} />
                    <Route path="website" element={<WebsitePagesPage />} />
                    <Route path="website/pages" element={<WebsitePagesPage />} />
                </Route>
                <Route
                    path="/dashboard/website/builder/:pageId"
                    element={
                        <ProtectedRoute mode="dashboard" ownerOnly>
                            <KeyedWebsiteBuilder />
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
