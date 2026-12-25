import { useCallback, useEffect, useState } from "react";
import { FiAlertCircle, FiRefreshCw } from "react-icons/fi";
import { useAuth } from "../../hooks/useAuth";
import { getDashboardOverview } from "../../services/dashboardService";
import BioCompletionChecklistCard from "./components/BioCompletionChecklistCard";
import PublicBioCard from "./components/PublicBioCard";
import QuickActionsCard from "./components/QuickActionsCard";
import RecentBookingsCard from "./components/RecentBookingsCard";
import StatCards from "./components/StatCards";
import "./DashboardPage.css";

function DashboardPage() {
    const { activeProfile } = useAuth();
    const [overview, setOverview] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    const handleRetry = useCallback(() => {
        setErrorMessage("");
        setIsLoading(true);
        setReloadKey((prev) => prev + 1);
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        const loadOverview = async () => {
            try {
                const res = await getDashboardOverview(controller.signal);
                setOverview(res?.data || null);
                setErrorMessage("");
            } catch (error) {
                if (error.name === "CanceledError" || error.code === "ERR_CANCELED") {
                    return;
                }
                setErrorMessage(
                    error.response?.data?.message ||
                        "Không thể tải dữ liệu tổng quan. Vui lòng thử lại."
                );
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        };

        loadOverview();

        return () => {
            controller.abort();
        };
    }, [reloadKey]);

    return (
        <div className="dashboard-overview">
            {errorMessage && (
                <div className="dash-error-banner" role="alert">
                    <div className="dash-error-banner__msg">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                    <button
                        type="button"
                        className="dash-btn dash-btn--secondary dash-btn--sm"
                        onClick={handleRetry}
                    >
                        <FiRefreshCw />
                        <span>Thử lại</span>
                    </button>
                </div>
            )}

            {!errorMessage && (
                <StatCards statistics={overview?.statistics} isLoading={isLoading} />
            )}

            <BioCompletionChecklistCard profile={activeProfile} />

            <div className="dashboard-main-grid">
                {!errorMessage ? (
                    <RecentBookingsCard bookings={overview?.recentBookings} isLoading={isLoading} />
                ) : (
                    <section className="dash-card">
                        <div className="dash-empty-state">
                            <p className="dash-empty-state__title">Không thể tải dữ liệu Dashboard</p>
                            <p className="dash-empty-state__desc">
                                Vui lòng kiểm tra kết nối máy chủ và bấm &ldquo;Thử lại&rdquo;.
                            </p>
                        </div>
                    </section>
                )}

                <div className="dashboard-side-col">
                    <PublicBioCard />
                    <QuickActionsCard />
                </div>
            </div>
        </div>
    );
}

export default DashboardPage;
