import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiAlertCircle, FiArrowLeft, FiRefreshCw } from "react-icons/fi";
import { getPublicPublishedPage } from "../../services/publicService";
import { useViewportDevice } from "../website/renderer/useViewportDevice";
import WebsiteRenderer from "../website/renderer/WebsiteRenderer";

function PublicWebsitePage({ initialOverrides = null }) {
    const { slug, pageSlug } = useParams();
    const device = useViewportDevice("desktop");

    const [pageData, setPageData] = useState(initialOverrides?.pageData || null);
    const [isLoading, setIsLoading] = useState(initialOverrides?.isLoading ?? true);
    const [statusError, setStatusError] = useState(initialOverrides?.statusError || null);
    const [errorMessage, setErrorMessage] = useState(initialOverrides?.errorMessage || "");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        if (initialOverrides?.skipFetch || !slug || !pageSlug) return undefined;

        const controller = new AbortController();
        let active = true;

        (async () => {
            setIsLoading(true);
            setStatusError(null);
            setErrorMessage("");
            try {
                const res = await getPublicPublishedPage(slug, pageSlug, controller.signal);
                if (!active) return;
                setPageData(res?.data || null);
            } catch (err) {
                if (!active || err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                const status = err.response?.status;
                if (status === 404) {
                    setStatusError(404);
                    setErrorMessage("Trang website không tồn tại hoặc chưa được xuất bản.");
                } else {
                    setStatusError(status || 500);
                    setErrorMessage(err.response?.data?.message || "Không thể tải trang website.");
                }
            } finally {
                if (active) {
                    setIsLoading(false);
                }
            }
        })();

        return () => {
            active = false;
            controller.abort();
        };
    }, [slug, pageSlug, reloadKey, initialOverrides?.skipFetch]);

    if (isLoading) {
        return (
            <div className="wb-public-state" aria-busy="true">
                <p>Đang tải trang website...</p>
            </div>
        );
    }

    if (statusError && statusError !== 404) {
        return (
            <div className="wb-public-state" role="alert">
                <FiAlertCircle />
                <p>{errorMessage || "Không thể tải trang website."}</p>
                <button type="button" className="wb-btn-secondary" onClick={() => setReloadKey((k) => k + 1)}>
                    <FiRefreshCw /> Thử lại
                </button>
            </div>
        );
    }

    if (statusError === 404 || !pageData?.page?.documentJson) {
        return (
            <div className="wb-public-state">
                <FiAlertCircle />
                <h2>Không tìm thấy trang</h2>
                <p>{errorMessage || "Trang website không tồn tại hoặc chưa được xuất bản."}</p>
                {slug && (
                    <Link to={`/public/${encodeURIComponent(slug)}`} className="wb-btn-secondary">
                        <FiArrowLeft /> Về trang Bio chính
                    </Link>
                )}
            </div>
        );
    }

    return (
        <main className="wb-public-page">
            <WebsiteRenderer
                document={pageData.page.documentJson}
                device={device}
                mode="public"
                liveData={{
                    profile: pageData.profile,
                    services: pageData.services || [],
                    availabilities: pageData.availabilities || [],
                    assetsMap: pageData.assetsMap || {}
                }}
            />
        </main>
    );
}

export default PublicWebsitePage;
