import { useCallback, useEffect, useState } from "react";
import { FiAlertCircle, FiCheckCircle, FiRefreshCw, FiSave } from "react-icons/fi";
import {
    getRestaurantSettings,
    updateRestaurantSettings
} from "../../services/restaurantService";
import "./RestaurantManagement.css";

function RestaurantSettingsPage({ initialOverrides = null }) {
    const [approvalMode, setApprovalMode] = useState(
        initialOverrides?.settings?.approvalMode || "MANUAL_APPROVAL"
    );
    const [defaultDiningMinutes, setDefaultDiningMinutes] = useState(
        initialOverrides?.settings?.defaultDiningMinutes !== undefined
            ? String(initialOverrides.settings.defaultDiningMinutes)
            : "90"
    );
    const [allowTableCombine, setAllowTableCombine] = useState(
        Boolean(initialOverrides?.settings?.allowTableCombine)
    );
    const [maxPartySize, setMaxPartySize] = useState(
        initialOverrides?.settings?.maxPartySize !== undefined
            ? String(initialOverrides.settings.maxPartySize)
            : "20"
    );

    const [isLoading, setIsLoading] = useState(
        initialOverrides?.isLoading !== undefined ? initialOverrides.isLoading : true
    );
    const [isSaving, setIsSaving] = useState(false);
    const [errorMessage, setErrorMessage] = useState(initialOverrides?.errorMessage || "");
    const [successMessage, setSuccessMessage] = useState(initialOverrides?.successMessage || "");

    const loadSettings = useCallback(async (signal) => {
        setIsLoading(true);
        setErrorMessage("");
        try {
            const res = await getRestaurantSettings(signal);
            const s = res?.data?.settings;
            if (signal?.aborted || !s) return;
            setApprovalMode(s.approvalMode || "MANUAL_APPROVAL");
            setDefaultDiningMinutes(String(s.defaultDiningMinutes ?? 90));
            setAllowTableCombine(Boolean(s.allowTableCombine));
            setMaxPartySize(String(s.maxPartySize ?? 20));
        } catch (err) {
            if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
            setErrorMessage(err.response?.data?.message || "Không thể tải cấu hình nhà hàng.");
        } finally {
            if (!signal?.aborted) {
                setIsLoading(false);
            }
        }
    }, []);

    useEffect(() => {
        if (initialOverrides?.skipFetch) return undefined;
        const controller = new AbortController();
        (async () => {
            try {
                const res = await getRestaurantSettings(controller.signal);
                const s = res?.data?.settings;
                if (controller.signal.aborted || !s) return;
                setApprovalMode(s.approvalMode || "MANUAL_APPROVAL");
                setDefaultDiningMinutes(String(s.defaultDiningMinutes ?? 90));
                setAllowTableCombine(Boolean(s.allowTableCombine));
                setMaxPartySize(String(s.maxPartySize ?? 20));
            } catch (err) {
                if (err.name === "CanceledError" || err.code === "ERR_CANCELED") return;
                setErrorMessage(err.response?.data?.message || "Không thể tải cấu hình nhà hàng.");
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        })();
        return () => controller.abort();
    }, [initialOverrides?.skipFetch]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSuccessMessage("");
        setErrorMessage("");

        const mins = Number(defaultDiningMinutes);
        if (!Number.isInteger(mins) || mins < 15 || mins > 720) {
            setErrorMessage("Thời lượng mặc định mỗi lượt phải từ 15 đến 720 phút.");
            return;
        }
        const maxGuests = Number(maxPartySize);
        if (!Number.isInteger(maxGuests) || maxGuests < 1 || maxGuests > 200) {
            setErrorMessage("Số khách tối đa phải từ 1 đến 200 người.");
            return;
        }

        setIsSaving(true);
        try {
            const res = await updateRestaurantSettings({
                approvalMode,
                defaultDiningMinutes: mins,
                allowTableCombine,
                maxPartySize: maxGuests
            });
            const saved = res?.data?.settings;
            if (saved) {
                setApprovalMode(saved.approvalMode);
                setDefaultDiningMinutes(String(saved.defaultDiningMinutes));
                setAllowTableCombine(Boolean(saved.allowTableCombine));
                setMaxPartySize(String(saved.maxPartySize));
            }
            setSuccessMessage(res?.message || "Lưu cấu hình nhà hàng thành công.");
        } catch (err) {
            setErrorMessage(err.response?.data?.message || "Không thể lưu cấu hình nhà hàng.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="rest-page">
            <div className="rest-header">
                <div>
                    <h2 className="rest-title">Cài đặt nhà hàng</h2>
                    <p className="rest-sub">
                        Thiết lập quy tắc tiếp nhận đặt bàn, thời lượng dùng bữa và ghép bàn.
                    </p>
                </div>
            </div>

            {errorMessage && (
                <div className="dash-error-banner" role="alert">
                    <div className="dash-error-banner__msg">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                    <button
                        type="button"
                        className="dash-btn dash-btn--secondary dash-btn--sm"
                        onClick={() => loadSettings()}
                    >
                        <FiRefreshCw /> Thử lại
                    </button>
                </div>
            )}

            {successMessage && (
                <div className="pm-alert pm-alert--success" role="status">
                    <FiCheckCircle />
                    <span>{successMessage}</span>
                </div>
            )}

            {isLoading ? (
                <section className="dash-card" aria-busy="true">
                    <p>Đang tải cấu hình nhà hàng...</p>
                </section>
            ) : (
                <section className="dash-card">
                    <form onSubmit={handleSubmit} className="rest-form" noValidate>
                        <div className="wb-field">
                            <span>Phương thức xác nhận đặt bàn</span>
                            <div className="rest-radio-group">
                                <label
                                    className={`rest-radio-card ${
                                        approvalMode === "AUTO_APPROVE" ? "is-selected" : ""
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="approvalMode"
                                        value="AUTO_APPROVE"
                                        checked={approvalMode === "AUTO_APPROVE"}
                                        onChange={(e) => setApprovalMode(e.target.value)}
                                        disabled={isSaving}
                                    />
                                    <div>
                                        <strong>Tự động xác nhận (AUTO_APPROVE)</strong>
                                        <p>
                                            Hệ thống sẽ tự xác nhận khi có đủ điều kiện và bàn phù hợp.
                                            Logic thực tế sẽ được thực hiện ở Group 4.
                                        </p>
                                    </div>
                                </label>

                                <label
                                    className={`rest-radio-card ${
                                        approvalMode === "MANUAL_APPROVAL" ? "is-selected" : ""
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="approvalMode"
                                        value="MANUAL_APPROVAL"
                                        checked={approvalMode === "MANUAL_APPROVAL"}
                                        onChange={(e) => setApprovalMode(e.target.value)}
                                        disabled={isSaving}
                                    />
                                    <div>
                                        <strong>Chủ quán duyệt thủ công (MANUAL_APPROVAL)</strong>
                                        <p>
                                            Khách gửi yêu cầu và chờ chủ quán xử lý. Logic thực tế sẽ
                                            được thực hiện ở Group 4.
                                        </p>
                                    </div>
                                </label>
                            </div>
                        </div>

                        <div className="rest-form-row">
                            <div className="wb-field">
                                <label htmlFor="rest-dining-minutes">Thời lượng mặc định mỗi lượt (phút)</label>
                                <input
                                    id="rest-dining-minutes"
                                    type="number"
                                    min={15}
                                    max={720}
                                    value={defaultDiningMinutes}
                                    onChange={(e) => setDefaultDiningMinutes(e.target.value)}
                                    disabled={isSaving}
                                    required
                                />
                            </div>

                            <div className="wb-field">
                                <label htmlFor="rest-max-party">Số khách tối đa mỗi lượt</label>
                                <input
                                    id="rest-max-party"
                                    type="number"
                                    min={1}
                                    max={200}
                                    value={maxPartySize}
                                    onChange={(e) => setMaxPartySize(e.target.value)}
                                    disabled={isSaving}
                                    required
                                />
                            </div>
                        </div>

                        <label className="pm-module-item">
                            <input
                                type="checkbox"
                                checked={allowTableCombine}
                                onChange={(e) => setAllowTableCombine(e.target.checked)}
                                disabled={isSaving}
                            />
                            <span>Cho phép ghép bàn khi nhóm khách vượt sức chứa một bàn đơn</span>
                        </label>

                        <div>
                            <button
                                type="submit"
                                className="dash-btn dash-btn--primary"
                                disabled={isSaving}
                            >
                                <FiSave /> {isSaving ? "Đang lưu..." : "Lưu cấu hình"}
                            </button>
                        </div>
                    </form>
                </section>
            )}
        </div>
    );
}

export default RestaurantSettingsPage;
