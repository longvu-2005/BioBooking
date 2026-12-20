export const RESERVATION_STATUS_LABELS = {
    pending: "Chờ duyệt",
    confirmed: "Đã xác nhận",
    rejected: "Đã từ chối",
    cancelled: "Đã hủy",
    completed: "Hoàn thành",
    no_show: "Không đến"
};

export const TABLE_STATUS_LABELS = {
    active: "Đang hoạt động",
    maintenance: "Đang bảo trì",
    inactive: "Ngừng sử dụng"
};

const hoChiMinhDateFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
});

export const getTodayInHoChiMinh = () => hoChiMinhDateFormatter.format(new Date());

export const addDaysToDateStr = (dateStr, days) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d + days));
    return utc.toISOString().slice(0, 10);
};

export const getCalendarRange = (anchorDate, mode) => {
    const safeAnchor = /^\d{4}-\d{2}-\d{2}$/.test(anchorDate || "")
        ? anchorDate
        : getTodayInHoChiMinh();

    if (mode === "day") {
        return { startDate: safeAnchor, endDate: safeAnchor };
    }

    const [y, m, d] = safeAnchor.split("-").map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d));

    if (mode === "week") {
        const dow = utc.getUTCDay();
        const mondayOffset = dow === 0 ? -6 : 1 - dow;
        const startDate = addDaysToDateStr(safeAnchor, mondayOffset);
        const endDate = addDaysToDateStr(startDate, 6);
        return { startDate, endDate };
    }

    // month (capped at 31 days max per Backend schedule limit)
    const firstDay = new Date(Date.UTC(y, m - 1, 1));
    const lastDay = new Date(Date.UTC(y, m, 0));
    return {
        startDate: firstDay.toISOString().slice(0, 10),
        endDate: lastDay.toISOString().slice(0, 10)
    };
};

export const enumerateDateRange = (startDate, endDate) => {
    const result = [];
    let cursor = startDate;
    let guard = 0;
    while (cursor <= endDate && guard < 35) {
        result.push(cursor);
        cursor = addDaysToDateStr(cursor, 1);
        guard += 1;
    }
    return result;
};

export const formatReservationCode = (id) =>
    id ? `#${String(id).slice(0, 8).toUpperCase()}` : "—";

export const formatDateVi = (dateStr) => {
    if (!dateStr) return "—";
    const parts = String(dateStr).slice(0, 10).split("-");
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : dateStr;
};

export const formatDateTimeVi = (value) => {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return new Intl.DateTimeFormat("vi-VN", {
        timeZone: "Asia/Ho_Chi_Minh",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    }).format(d);
};

export const timeToMinutes = (hhmm) => {
    if (!hhmm || typeof hhmm !== "string") return 0;
    const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
};

export const minutesToTime = (totalMins) => {
    const clamped = Math.max(0, Math.min(24 * 60, totalMins));
    const h = String(Math.floor(clamped / 60)).padStart(2, "0");
    const m = String(clamped % 60).padStart(2, "0");
    return `${h}:${m}`;
};
