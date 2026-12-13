import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

function ProtectedRoute({ children, mode = "dashboard", ownerOnly = false }) {
    const { isAuthenticated, isCheckingAuth, needsProfileSetup, user } = useAuth();

    if (isCheckingAuth) {
        return null;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (mode === "admin") {
        if (user?.role !== "admin") {
            return <Navigate to={needsProfileSetup ? "/onboarding" : "/dashboard"} replace />;
        }
        return children;
    }

    if (ownerOnly && user?.role !== "owner") {
        return <Navigate to="/admin" replace />;
    }

    if (mode === "onboarding" && !needsProfileSetup) {
        return <Navigate to={user?.role === "admin" ? "/admin" : "/dashboard"} replace />;
    }

    if (mode === "dashboard" && needsProfileSetup) {
        return <Navigate to="/onboarding" replace />;
    }

    return children;
}

export default ProtectedRoute;
