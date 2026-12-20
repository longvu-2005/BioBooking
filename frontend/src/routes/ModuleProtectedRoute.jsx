import { Navigate } from "react-router-dom";
import { resolveProfileModules } from "../config/businessModules";
import { useAuth } from "../hooks/useAuth";

function ModuleProtectedRoute({ children, requiredModule, profileOverride }) {
    const { profile: authProfile, isCheckingAuth } = useAuth();
    if (isCheckingAuth) {
        return null;
    }

    const effectiveProfile = profileOverride !== undefined ? profileOverride : authProfile;
    const enabledModules = resolveProfileModules(effectiveProfile);

    if (!enabledModules.includes(requiredModule)) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
}

export default ModuleProtectedRoute;
