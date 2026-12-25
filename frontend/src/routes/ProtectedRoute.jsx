import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

function ProtectedRoute({ children, mode = "dashboard", ownerOnly = false }) {
    const { isAuthenticated, isCheckingAuth, needsProfileSetup, isCompletingFirstBio, user } =
        useAuth();
    const shouldStayInOnboarding = needsProfileSetup || isCompletingFirstBio;

    if (isCheckingAuth) {
        return null;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (mode === "admin") {
        if (user?.role !== "admin") {
            return <Navigate to={shouldStayInOnboarding ? "/onboarding" : "/dashboard"} replace />;
        }
        return children;
    }

    if (ownerOnly && user?.role !== "owner") {
        return <Navigate to="/admin" replace />;
    }

    if (mode === "onboarding" && !shouldStayInOnboarding) {
        return <Navigate to={user?.role === "admin" ? "/admin" : "/dashboard"} replace />;
    }

    if (mode === "dashboard" && shouldStayInOnboarding) {
        return <Navigate to="/onboarding" replace />;
    }

    return children;
}

export default ProtectedRoute;
