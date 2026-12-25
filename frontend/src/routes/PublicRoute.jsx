import { Navigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

function PublicRoute({ children }) {
    const { isAuthenticated, isCheckingAuth, needsProfileSetup, isCompletingFirstBio, user } =
        useAuth();

    if (isCheckingAuth) {
        return null;
    }

    if (isAuthenticated) {
        if (user?.role === "admin") {
            return <Navigate to="/admin" replace />;
        }
        return (
            <Navigate
                to={needsProfileSetup || isCompletingFirstBio ? "/onboarding" : "/dashboard"}
                replace
            />
        );
    }

    return children;
}

export default PublicRoute;
