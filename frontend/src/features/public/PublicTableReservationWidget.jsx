import { useEffect, useMemo, useState } from "react";
import { FiAlertCircle, FiCalendar, FiCheckCircle, FiClock, FiRefreshCw } from "react-icons/fi";
import {
    createPublicReservation,
    getPublicReservationOptions
} from "../../services/publicService";
import {
    DAY_LABELS,
    buildPublicReservationTimeSlots,
    getNowInHoChiMinh
} from "./publicReservationUtils";

function PublicTableReservationWidget({
    slug,
    title = "Đặt bàn trực tuyến",
    containerStyle = {},
    initialOverrides = null
}) {
    const [options, setOptions] = useState(initialOverrides?.options || null);
    const [isLoadingOptions, setIsLoadingOptions] = useState(
        Boolean(initialOverrides?.isLoadingOptions)
    );
    const [optionsError, setOptionsError] = useState(initialOverrides?.optionsError || "");
    const [optionsReloadKey, setOptionsReloadKey] = useState(0);

    const [reservationDate, setReservationDate] = useState(
        () => initialOverrides?.reservationDate || getNowInHoChiMinh().dateStr
    );
    const [startTime, setStartTime] = useState(initialOverrides?.startTime || "18:00");
    const [partySize, setPartySize] = useState("2");
    const [areaPreference, setAreaPreference] = useState("");
    const [customerName, setCustomerName] = useState("");
    const [customerPhone, setCustomerPhone] = useState("");
    const [customerEmail, setCustomerEmail] = useState("");
    const [customerNote, setCustomerNote] = useState("");

    const [isSubmitting, setIsSubmitting] = useState(Boolean(initialOverrides?.isSubmitting));
    const [submitError, setSubmitError] = useState(initialOverrides?.submitError || "");
    const [submittedResult, setSubmittedResult] = useState(initialOverrides?.submittedResult || null);

    useEffect(() => {
        if (!slug || initialOverrides?.skipFetch) return undefined;
        const controller = new AbortController();
        (async () => {
            await Promise.resolve();
            if (controller.signal.aborted) return;
            setIsLoadingOptions(true);
            setOptionsError("");
            try {
                const res = await getPublicReservationOptions(slug, controller.signal);
                if (!controller.signal.aborted && res?.data) {
                    setOptions(res.data);
                }
            } catch (err) {
                if (
                    err?.name === "CanceledError" ||
                    err?.code === "ERR_CANCELED" ||
                    controller.signal.aborted
                ) {
                    return;
                }
                setOptionsError(
                    err?.response?.data?.message || "Không thể tải thông tin giờ hoạt động của cửa hàng."
                );
            } finally {
                if (!controller.signal.aborted) {
                    setIsLoadingOptions(false);
                }
            }
        })();
        return () => controller.abort();
    }, [slug, optionsReloadKey, initialOverrides?.skipFetch]);

    const approvalMode = options?.settings?.approvalMode || "MANUAL_APPROVAL";
    const maxPartySize = options?.settings?.maxPartySize || 20;
    const defaultDiningMinutes = options?.settings?.defaultDiningMinutes || 90;
    const areas = options?.areas || [];
    const availabilities = useMemo(() => options?.availabilities || [], [options?.availabilities]);

    const closedDaysLabel = useMemo(() => {
        const closed = availabilities
            .filter((a) => a.isDayOff)
            .map((a) => DAY_LABELS[Number(a.dayOfWeek)])
            .filter(Boolean);
        return closed.length > 0 ? closed.join(", ") : "";
    }, [availabilities]);

    const nowInVn = getNowInHoChiMinh();
    const isPastDate = Boolean(reservationDate && reservationDate < nowInVn.dateStr);

    const scheduleInfo = useMemo(
        () =>
            buildPublicReservationTimeSlots({
                availabilities,
                reservationDate,
                defaultDiningMinutes,
                nowInVn
            }),
        [availabilities, reservationDate, defaultDiningMinutes, nowInVn]
    );

    const availableSlots = scheduleInfo.slots.filter((s) => s.available);
    const hasNoSlotsForOpenDay =
        scheduleInfo.hasSchedule && !scheduleInfo.isDayOff && availableSlots.length === 0;

    const effectiveStartTime = useMemo(() => {
        if (!scheduleInfo.hasSchedule || scheduleInfo.isDayOff || availableSlots.length === 0) {
            return startTime;
        }
        if (availableSlots.some((s) => s.time === startTime)) {
            return startTime;
        }
        return availableSlots[0].time;
    }, [scheduleInfo.hasSchedule, scheduleInfo.isDayOff, availableSlots, startTime]);

    const isFormBlockedBySchedule =
        isPastDate || scheduleInfo.isDayOff || hasNoSlotsForOpenDay;

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!slug || isSubmitting) return;
        setSubmitError("");

        const latestNow = getNowInHoChiMinh();
        if (!reservationDate || reservationDate < latestNow.dateStr) {
            setSubmitError("Không thể đặt bàn cho ngày trong quá khứ.");
            return;
        }
        if (scheduleInfo.isDayOff) {
            setSubmitError("Cửa hàng nghỉ vào ngày đã chọn. Vui lòng chọn ngày khác.");
            return;
        }
        if (hasNoSlotsForOpenDay) {
            setSubmitError("Không còn khung giờ nhận đặt bàn cho ngày đã chọn.");
            return;
        }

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
                startTime: effectiveStartTime,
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
                <div>
                    <h3 className="wb-block-title">{title}</h3>
                    <p className="wb-resv-mode-pill">
                        {approvalMode === "AUTO_APPROVE"
                            ? "Xác nhận tự động — Bàn được giữ ngay nếu còn chỗ"
                            : "Duyệt thủ công — Cửa hàng sẽ xác nhận yêu cầu của bạn"}
                    </p>
                </div>
            </div>

            {isLoadingOptions && (
                <p className="wb-resv-loading">Đang tải thông tin giờ hoạt động...</p>
            )}

            {optionsError && (
                <div className="wb-form-error" role="alert">
                    <FiAlertCircle />
                    <span>{optionsError}</span>
                    <button
                        type="button"
                        className="wb-btn-secondary wb-btn-sm"
                        onClick={() => setOptionsReloadKey((k) => k + 1)}
                    >
                        <FiRefreshCw /> Thử lại
                    </button>
                </div>
            )}

            {options && (
                <div className="wb-resv-info-box">
                    <span>
                        <FiClock /> Thời lượng dự kiến: <strong>{defaultDiningMinutes} phút</strong> · Tối đa{" "}
                        <strong>{maxPartySize} khách</strong>
                    </span>
                    {scheduleInfo.openWindow && (
                        <span>
                            Giờ mở cửa ngày chọn: <strong>{scheduleInfo.openWindow.startTime} – {scheduleInfo.openWindow.endTime}</strong>
                        </span>
                    )}
                    {closedDaysLabel && (
                        <span>
                            Ngày nghỉ hàng tuần: <strong>{closedDaysLabel}</strong>
                        </span>
                    )}
                </div>
            )}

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

                    {isPastDate && (
                        <div className="wb-form-error" role="alert">
                            <FiAlertCircle /> Không thể đặt bàn cho ngày trong quá khứ.
                        </div>
                    )}

                    {!isPastDate && scheduleInfo.isDayOff && (
                        <div className="wb-form-error" role="alert">
                            <FiAlertCircle /> Cửa hàng nghỉ vào ngày đã chọn. Vui lòng chọn ngày khác.
                        </div>
                    )}

                    {!isPastDate && hasNoSlotsForOpenDay && (
                        <div className="wb-form-error" role="alert">
                            <FiAlertCircle /> Hôm nay đã hết khung giờ nhận đặt bàn. Vui lòng chọn ngày khác.
                        </div>
                    )}

                    <div className="wb-field">
                        <label htmlFor="wb-resv-date">Ngày đặt bàn</label>
                        <input
                            id="wb-resv-date"
                            type="date"
                            value={reservationDate}
                            min={nowInVn.dateStr}
                            onChange={(e) => {
                                setReservationDate(e.target.value);
                                setSubmitError("");
                            }}
                            required
                        />
                    </div>

                    <div className="wb-field">
                        <label htmlFor="wb-resv-time">Giờ đến</label>
                        {scheduleInfo.hasSchedule && !scheduleInfo.isDayOff && scheduleInfo.slots.length > 0 ? (
                            <select
                                id="wb-resv-time"
                                value={effectiveStartTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                disabled={hasNoSlotsForOpenDay}
                                required
                            >
                                {scheduleInfo.slots.map((slot) => (
                                    <option key={slot.time} value={slot.time} disabled={!slot.available}>
                                        {slot.time}
                                        {!slot.available ? " (Đã qua / Không khả dụng)" : ""}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <input
                                id="wb-resv-time"
                                type="time"
                                value={startTime}
                                onChange={(e) => setStartTime(e.target.value)}
                                disabled={scheduleInfo.isDayOff || isPastDate}
                                required
                            />
                        )}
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

                    <button
                        type="submit"
                        className="wb-btn-primary"
                        disabled={isSubmitting || isFormBlockedBySchedule}
                    >
                        {isSubmitting
                            ? "Đang gửi yêu cầu..."
                            : !options
                            ? "Xác nhận đặt bàn"
                            : approvalMode === "AUTO_APPROVE"
                            ? "Đặt bàn & Xác nhận ngay"
                            : "Gửi yêu cầu đặt bàn"}
                    </button>
                </form>
            )}
        </div>
    );
}

export default PublicTableReservationWidget;
