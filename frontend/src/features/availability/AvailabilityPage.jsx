import { useEffect, useState } from "react";
import { FiAlertCircle, FiCheckCircle, FiClock, FiRefreshCw, FiSave } from "react-icons/fi";
import { getAvailabilities, updateAvailabilities } from "../../services/availabilityService";
import "./AvailabilityPage.css";

const DAY_LABELS = {
    1: "Thứ 2",
    2: "Thứ 3",
    3: "Thứ 4",
    4: "Thứ 5",
    5: "Thứ 6",
    6: "Thứ 7",
    0: "Chủ Nhật"
};

const DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const SLOT_OPTIONS = [15, 30, 45, 60, 90, 120];

const toMinutes = (hhmm) => {
    const [h, m] = (hhmm || "00:00").split(":").map(Number);
    return h * 60 + m;
};

function AvailabilityPage() {
    const [days, setDays] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        const controller = new AbortController();

        const load = async () => {
            try {
                const res = await getAvailabilities(controller.signal);
                const raw = res?.data?.availabilities || [];
                const byDay = new Map(raw.map((d) => [d.dayOfWeek, d]));
                setDays(DISPLAY_ORDER.map((dayNum) => byDay.get(dayNum)).filter(Boolean));
                setErrorMessage("");
            } catch (error) {
                if (error.name === "CanceledError" || error.code === "ERR_CANCELED") {
                    return;
                }
                setErrorMessage(
                    error.response?.data?.message || "Không thể tải khung giờ hoạt động."
                );
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoading(false);
                }
            }
        };

        load();
        return () => controller.abort();
    }, [reloadKey]);

    const handleDayChange = (dayOfWeek, patch) => {
        setDays((prev) =>
            prev.map((item) => (item.dayOfWeek === dayOfWeek ? { ...item, ...patch } : item))
        );
        setErrorMessage("");
        setSuccessMessage("");
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (isSaving) return;

        for (const item of days) {
            if (!item.isDayOff && toMinutes(item.endTime) <= toMinutes(item.startTime)) {
                setErrorMessage(
                    `${DAY_LABELS[item.dayOfWeek]}: Giờ đóng cửa phải lớn hơn giờ mở cửa.`
                );
                return;
            }
        }

        setIsSaving(true);
        setErrorMessage("");
        setSuccessMessage("");

        try {
            const res = await updateAvailabilities(
                days.map((d) => ({
                    dayOfWeek: d.dayOfWeek,
                    startTime: d.startTime,
                    endTime: d.endTime,
                    slotInterval: Number(d.slotInterval),
                    isDayOff: Boolean(d.isDayOff)
                }))
            );
            const raw = res?.data?.availabilities || [];
            const byDay = new Map(raw.map((d) => [d.dayOfWeek, d]));
            setDays(DISPLAY_ORDER.map((dayNum) => byDay.get(dayNum)).filter(Boolean));
            setSuccessMessage(res?.message || "Cập nhật khung giờ hoạt động thành công.");
        } catch (error) {
            setErrorMessage(
                error.response?.data?.message || "Không thể lưu khung giờ hoạt động."
            );
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="avail-page">
            {errorMessage && (
                <div className="dash-error-banner" role="alert">
                    <div className="dash-error-banner__msg">
                        <FiAlertCircle />
                        <span>{errorMessage}</span>
                    </div>
                    {days.length === 0 && (
                        <button
                            type="button"
                            className="dash-btn dash-btn--secondary dash-btn--sm"
                            onClick={() => {
                                setIsLoading(true);
                                setReloadKey((p) => p + 1);
                            }}
                        >
                            <FiRefreshCw />
                            <span>Thử lại</span>
                        </button>
                    )}
                </div>
            )}

            {successMessage && (
                <div className="pm-alert pm-alert--success" role="status">
                    <FiCheckCircle />
                    <span>{successMessage}</span>
                </div>
            )}

            <section className="dash-card">
                <div className="dash-card__header">
                    <div>
                        <h2 className="dash-card__title">Lịch hoạt động hàng tuần</h2>
                        <p className="avail-subtitle">
                            Thiết lập giờ mở cửa, ngày nghỉ và khoảng thời gian mỗi khung giờ đặt lịch.
                        </p>
                    </div>
                </div>

                {isLoading ? (
                    <div className="recent-skeleton">
                        {[1, 2, 3, 4].map((r) => (
                            <div key={r} className="skeleton-line skeleton-line--row" />
                        ))}
                    </div>
                ) : (
                    <form onSubmit={handleSave}>
                        <div className="avail-list">
                            {days.map((item) => (
                                <div
                                    key={item.dayOfWeek}
                                    className={`avail-row ${item.isDayOff ? "is-day-off" : ""}`}
                                >
                                    <div className="avail-day-col">
                                        <span className="avail-day-name">{DAY_LABELS[item.dayOfWeek]}</span>
                                        <label className="avail-toggle">
                                            <input
                                                type="checkbox"
                                                checked={!item.isDayOff}
                                                onChange={(e) =>
                                                    handleDayChange(item.dayOfWeek, {
                                                        isDayOff: !e.target.checked
                                                    })
                                                }
                                                disabled={isSaving}
                                            />
                                            <span>{item.isDayOff ? "Ngày nghỉ" : "Mở cửa"}</span>
                                        </label>
                                    </div>

                                    {!item.isDayOff ? (
                                        <div className="avail-controls">
                                            <div className="avail-time-pair">
                                                <label>
                                                    <span>Mở cửa</span>
                                                    <input
                                                        type="time"
                                                        value={item.startTime}
                                                        onChange={(e) =>
                                                            handleDayChange(item.dayOfWeek, {
                                                                startTime: e.target.value
                                                            })
                                                        }
                                                        disabled={isSaving}
                                                    />
                                                </label>
                                                <label>
                                                    <span>Đóng cửa</span>
                                                    <input
                                                        type="time"
                                                        value={item.endTime}
                                                        onChange={(e) =>
                                                            handleDayChange(item.dayOfWeek, {
                                                                endTime: e.target.value
                                                            })
                                                        }
                                                        disabled={isSaving}
                                                    />
                                                </label>
                                            </div>

                                            <label className="avail-interval">
                                                <span>
                                                    <FiClock /> Bước slot
                                                </span>
                                                <select
                                                    value={item.slotInterval}
                                                    onChange={(e) =>
                                                        handleDayChange(item.dayOfWeek, {
                                                            slotInterval: Number(e.target.value)
                                                        })
                                                    }
                                                    disabled={isSaving}
                                                >
                                                    {SLOT_OPTIONS.map((mins) => (
                                                        <option key={mins} value={mins}>
                                                            {mins} phút
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                        </div>
                                    ) : (
                                        <div className="avail-off-note">
                                            Không nhận đặt lịch trong ngày này
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="avail-actions">
                            <button type="submit" className="dash-btn dash-btn--primary" disabled={isSaving}>
                                <FiSave />
                                <span>{isSaving ? "Đang lưu..." : "Lưu lịch hoạt động"}</span>
                            </button>
                        </div>
                    </form>
                )}
            </section>
        </div>
    );
}

export default AvailabilityPage;
