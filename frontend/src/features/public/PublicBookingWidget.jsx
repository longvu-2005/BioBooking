import { useEffect, useRef, useState } from "react";
import { FiAlertCircle, FiCalendar, FiCheckCircle, FiClock } from "react-icons/fi";
import { createPublicBooking, getPublicSlots } from "../../services/publicService";

const hoChiMinhDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

const getTodayInHoChiMinh = () => hoChiMinhDateFormatter.format(new Date());

const formatCurrencyVND = (amount) =>
    new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(amount) || 0);

function PublicBookingWidget({
    slug,
    services = [],
    title = "Đặt lịch ngay",
    bookingStyle
}) {
    const [selectedServiceId, setSelectedServiceId] = useState(() => services[0]?.id || "");
    const [bookingDate, setBookingDate] = useState(() => getTodayInHoChiMinh());
    const [slotsInfo, setSlotsInfo] = useState({ isDayOff: false, availableSlots: [] });
    const [isLoadingSlots, setIsLoadingSlots] = useState(false);
    const [slotsError, setSlotsError] = useState("");
    const [selectedSlot, setSelectedSlot] = useState("");
    const [slotsReloadNonce, setSlotsReloadNonce] = useState(0);
    const slotsReqRef = useRef(0);

    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [customerNote, setCustomerNote] = useState("");
    const [submitError, setSubmitError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [confirmedBooking, setConfirmedBooking] = useState(null);

    const effectiveSlotsInfo =
        !slug || !selectedServiceId || !bookingDate
            ? { isDayOff: false, availableSlots: [] }
            : slotsInfo;

    useEffect(() => {
        if (!slug || !selectedServiceId || !bookingDate) {
            return undefined;
        }

        const reqId = ++slotsReqRef.current;
        const controller = new AbortController();
        let active = true;

        (async () => {
            setIsLoadingSlots(true);
            setSlotsError("");
            try {
                const res = await getPublicSlots(slug, selectedServiceId, bookingDate, controller.signal);
                if (!active || slotsReqRef.current !== reqId) return;
                const d = res?.data || {};
                setSlotsInfo({
                    isDayOff: Boolean(d.isDayOff),
                    availableSlots: Array.isArray(d.availableSlots) ? d.availableSlots : []
                });
            } catch (err) {
                if (!active || slotsReqRef.current !== reqId || err.name === "CanceledError" || err.code === "ERR_CANCELED") {
                    return;
                }
                setSlotsError(err.response?.data?.message || "Không thể tải khung giờ trống.");
            } finally {
                if (active && slotsReqRef.current === reqId) {
                    setIsLoadingSlots(false);
                }
            }
        })();

        return () => {
            active = false;
            controller.abort();
        };
    }, [slug, selectedServiceId, bookingDate, slotsReloadNonce]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!slug || !selectedServiceId || !bookingDate || !selectedSlot || isSubmitting) return;

        setIsSubmitting(true);
        setSubmitError("");
        try {
            const res = await createPublicBooking(slug, {
                serviceId: selectedServiceId,
                bookingDate,
                startTime: selectedSlot,
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                note: customerNote.trim() || undefined
            });
            setConfirmedBooking(res?.data?.booking || { bookingDate, startTime: selectedSlot });
            setSelectedSlot("");
            setSlotsReloadNonce((n) => n + 1);
        } catch (err) {
            setSubmitError(err.response?.data?.message || "Không thể đặt lịch. Vui lòng thử lại.");
            if (err.response?.status === 409) {
                setSelectedSlot("");
                setSlotsReloadNonce((n) => n + 1);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="wb-booking-public" style={bookingStyle}>
            <div className="wb-booking-preview__header">
                <FiCalendar />
                <h3 className="wb-block-title">{title}</h3>
            </div>

            {confirmedBooking ? (
                <div className="wb-booking-confirmed" role="status">
                    <FiCheckCircle />
                    <div>
                        <strong>Đặt lịch thành công!</strong>
                        <p>
                            Ngày {confirmedBooking.bookingDate} lúc {confirmedBooking.startTime}.
                        </p>
                    </div>
                    <button
                        type="button"
                        className="wb-btn-secondary wb-btn-sm"
                        onClick={() => setConfirmedBooking(null)}
                    >
                        Đặt lịch khác
                    </button>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="wb-booking-form">
                    {submitError && (
                        <div className="wb-form-error" role="alert">
                            <FiAlertCircle /> {submitError}
                        </div>
                    )}

                    <div className="wb-field">
                        <label htmlFor="wb-bk-service">Chọn dịch vụ</label>
                        <select
                            id="wb-bk-service"
                            value={selectedServiceId}
                            onChange={(e) => {
                                slotsReqRef.current += 1;
                                setSelectedServiceId(e.target.value);
                                setSelectedSlot("");
                                setSubmitError("");
                            }}
                            required
                        >
                            {services.length === 0 && <option value="">Chưa có dịch vụ</option>}
                            {services.map((svc) => (
                                <option key={svc.id} value={svc.id}>
                                    {svc.name} · {formatCurrencyVND(svc.price)} ({svc.durationMinutes} phút)
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-bk-date">Chọn ngày</label>
                        <input
                            id="wb-bk-date"
                            type="date"
                            value={bookingDate}
                            min={getTodayInHoChiMinh()}
                            onChange={(e) => {
                                slotsReqRef.current += 1;
                                setBookingDate(e.target.value);
                                setSelectedSlot("");
                                setSubmitError("");
                            }}
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <span>Khung giờ trống</span>
                        {isLoadingSlots ? (
                            <p><FiClock /> Đang tải khung giờ...</p>
                        ) : slotsError ? (
                            <div className="wb-form-error" role="alert">
                                <FiAlertCircle /> {slotsError}
                            </div>
                        ) : effectiveSlotsInfo.isDayOff ? (
                            <p>Cửa hàng nghỉ vào ngày này.</p>
                        ) : effectiveSlotsInfo.availableSlots.length === 0 ? (
                            <p>Không còn khung giờ trống.</p>
                        ) : (
                            <div className="wb-slot-grid">
                                {effectiveSlotsInfo.availableSlots.map((slot) => (
                                    <button
                                        key={slot}
                                        type="button"
                                        className={`wb-cat-chip ${selectedSlot === slot ? "is-active" : ""}`}
                                        onClick={() => setSelectedSlot(slot)}
                                    >
                                        {slot}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-bk-name">Họ tên</label>
                        <input
                            id="wb-bk-name"
                            type="text"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="Nguyễn Văn A"
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-bk-phone">Số điện thoại</label>
                        <input
                            id="wb-bk-phone"
                            type="tel"
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            placeholder="0901234567"
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-bk-note">Ghi chú (tuỳ chọn)</label>
                        <input
                            id="wb-bk-note"
                            type="text"
                            value={customerNote}
                            onChange={(e) => setCustomerNote(e.target.value)}
                        />
                    </div>

                    <button
                        type="submit"
                        className="wb-btn-primary"
                        disabled={!selectedServiceId || !bookingDate || !selectedSlot || isSubmitting}
                    >
                        {isSubmitting ? "Đang gửi..." : "Xác nhận đặt lịch"}
                    </button>
                </form>
            )}
        </div>
    );
}

export default PublicBookingWidget;
