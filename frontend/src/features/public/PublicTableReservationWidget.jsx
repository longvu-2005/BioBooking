import { useEffect, useState } from "react";
import { FiAlertCircle, FiCalendar, FiCheckCircle } from "react-icons/fi";
import {
    createPublicReservation,
    getPublicReservationOptions
} from "../../services/publicService";

const hoChiMinhDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

const getTodayInHoChiMinh = () => hoChiMinhDateFormatter.format(new Date());

function PublicTableReservationWidget({
    slug,
    title = "Đặt bàn trực tuyến",
    containerStyle = {},
    initialOverrides = null
}) {
    const [options, setOptions] = useState(initialOverrides?.options || null);
    const [reservationDate, setReservationDate] = useState(() => getTodayInHoChiMinh());
    const [startTime, setStartTime] = useState("18:00");
    const [partySize, setPartySize] = useState("2");
    const [areaPreference, setAreaPreference] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [customerEmail, setCustomerEmail] = useState("");
    const [customerNote, setCustomerNote] = useState("");

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState(initialOverrides?.submitError || "");
    const [submittedResult, setSubmittedResult] = useState(initialOverrides?.submittedResult || null);

    useEffect(() => {
        if (!slug || initialOverrides?.skipFetch) return undefined;
        const controller = new AbortController();
        (async () => {
            try {
                const res = await getPublicReservationOptions(slug, controller.signal);
                if (!controller.signal.aborted && res?.data) {
                    setOptions(res.data);
                }
            } catch {
                // Keep defaults when options cannot be loaded
            }
        })();
        return () => controller.abort();
    }, [slug, initialOverrides?.skipFetch]);

    const maxPartySize = options?.settings?.maxPartySize || 20;
    const areas = options?.areas || [];

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!slug || isSubmitting) return;
        setSubmitError("");

        const parsedParty = Number(partySize);
        if (!Number.isInteger(parsedParty) || parsedParty < 1 || parsedParty > maxPartySize) {
            setSubmitError(`Số lượng khách phải từ 1 đến ${maxPartySize} người.`);
            return;
        }
        if (!customerName.trim() || !customerPhone.trim()) {
            setSubmitError("Vui lòng nhập đầy đủ họ tên và số điện thoại.");
            return;
        }

        setIsSubmitting(true);
        try {
            const res = await createPublicReservation(slug, {
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                customerEmail: customerEmail.trim() || undefined,
                reservationDate,
                startTime,
                partySize: parsedParty,
                areaPreference: areaPreference || undefined,
                customerNote: customerNote.trim() || undefined
            });
            setSubmittedResult(res?.data?.reservation || { status: "pending" });
        } catch (err) {
            setSubmitError(
                err.response?.data?.message || "Không thể gửi yêu cầu đặt bàn. Vui lòng thử lại."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="wb-booking-public" style={containerStyle}>
            <div className="wb-booking-preview__header">
                <FiCalendar />
                <h3 className="wb-block-title">{title}</h3>
            </div>

            {submittedResult ? (
                <div className="wb-booking-confirmed" role="status">
                    <FiCheckCircle />
                    <div>
                        <strong>
                            {submittedResult.status === "confirmed"
                                ? "Đặt bàn đã được xác nhận!"
                                : "Đã gửi yêu cầu đặt bàn — đang chờ chủ quán duyệt"}
                        </strong>
                        <p>
                            Ngày {submittedResult.reservationDate} lúc {submittedResult.startTime} ·{" "}
                            {submittedResult.partySize} khách.
                        </p>
                        {submittedResult.assignedTables?.length > 0 && (
                            <p>
                                Bàn:{" "}
                                {submittedResult.assignedTables
                                    .map((t) => `${t.tableCode} (${t.capacity} chỗ)`)
                                    .join(", ")}
                            </p>
                        )}
                    </div>
                    <button
                        type="button"
                        className="wb-btn-secondary wb-btn-sm"
                        onClick={() => setSubmittedResult(null)}
                    >
                        Đặt bàn khác
                    </button>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="wb-booking-form" noValidate>
                    {submitError && (
                        <div className="wb-form-error" role="alert">
                            <FiAlertCircle /> {submitError}
                        </div>
                    )}

                    <div className="wb-field">
                        <label htmlFor="wb-resv-date">Ngày đặt bàn</label>
                        <input
                            id="wb-resv-date"
                            type="date"
                            value={reservationDate}
                            min={getTodayInHoChiMinh()}
                            onChange={(e) => setReservationDate(e.target.value)}
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-resv-time">Giờ đến</label>
                        <input
                            id="wb-resv-time"
                            type="time"
                            value={startTime}
                            onChange={(e) => setStartTime(e.target.value)}
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-resv-party">Số lượng khách (tối đa {maxPartySize})</label>
                        <input
                            id="wb-resv-party"
                            type="number"
                            min={1}
                            max={maxPartySize}
                            value={partySize}
                            onChange={(e) => setPartySize(e.target.value)}
                            required
                        />
                    </div>

                    {areas.length > 0 && (
                        <div className="wb-field">
                            <label htmlFor="wb-resv-area">Khu vực ưu tiên</label>
                            <select
                                id="wb-resv-area"
                                value={areaPreference}
                                onChange={(e) => setAreaPreference(e.target.value)}
                            >
                                <option value="">Bất kỳ khu vực</option>
                                {areas.map((a) => (
                                    <option key={a} value={a}>
                                        {a}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="wb-field">
                        <label htmlFor="wb-resv-name">Họ tên *</label>
                        <input
                            id="wb-resv-name"
                            type="text"
                            value={customerName}
                            onChange={(e) => setCustomerName(e.target.value)}
                            placeholder="Nguyễn Văn A"
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-resv-phone">Số điện thoại *</label>
                        <input
                            id="wb-resv-phone"
                            type="tel"
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(e.target.value)}
                            placeholder="0901234567"
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-resv-email">Email (tùy chọn)</label>
                        <input
                            id="wb-resv-email"
                            type="email"
                            value={customerEmail}
                            onChange={(e) => setCustomerEmail(e.target.value)}
                            placeholder="khach@example.com"
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-resv-note">Ghi chú</label>
                        <textarea
                            id="wb-resv-note"
                            rows={2}
                            value={customerNote}
                            onChange={(e) => setCustomerNote(e.target.value)}
                            placeholder="Ghế trẻ em, bàn yên tĩnh..."
                        />
                    </div>

                    <button type="submit" className="wb-btn-primary" disabled={isSubmitting}>
                        {isSubmitting ? "Đang gửi yêu cầu..." : "Xác nhận đặt bàn"}
                    </button>
                </form>
            )}
        </div>
    );
}

export default PublicTableReservationWidget;
