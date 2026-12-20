export const DAY_LABELS = [
    "Chủ nhật",
    "Thứ 2",
    "Thứ 3",
    "Thứ 4",
    "Thứ 5",
    "Thứ 6",
    "Thứ 7"
];

const hoChiMinhDateTimeFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
});

export const getNowInHoChiMinh = (ref = new Date()) => {
    const parts = hoChiMinhDateTimeFormatter.formatToParts(ref);
    const map = {};
    for (const p of parts) {
        if (p.type !== "literal") map[p.type] = p.value;
    }
    const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
    const minute = Number(map.minute);
    return {
        dateStr: `${map.year}-${map.month}-${map.day}`,
        minutesOfDay: hour * 60 + minute
    };
};

const toMinutes = (hhmm) => {
    if (!hhmm || typeof hhmm !== "string") return 0;
    const [h, m] = hhmm.slice(0, 5).split(":").map(Number);
    return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
};

const minutesToTime = (totalMins) => {
    const h = String(Math.floor(totalMins / 60)).padStart(2, "0");
    const m = String(totalMins % 60).padStart(2, "0");
    return `${h}:${m}`;
};

const getDayOfWeekFromDateStr = (dateStr) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "")) return null;
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

export function buildPublicReservationTimeSlots({
    availabilities = [],
    reservationDate,
    defaultDiningMinutes = 90,
    nowInVn = getNowInHoChiMinh()
}) {
    if (!Array.isArray(availabilities) || availabilities.length === 0) {
        return { hasSchedule: false, isDayOff: false, openWindow: null, slots: [] };
    }

    const dow = getDayOfWeekFromDateStr(reservationDate);
    if (dow === null) {
        return { hasSchedule: true, isDayOff: false, openWindow: null, slots: [] };
    }

    const dayAvail = availabilities.find((a) => Number(a.dayOfWeek) === dow);
    if (!dayAvail || dayAvail.isDayOff) {
        return { hasSchedule: true, isDayOff: true, openWindow: null, slots: [] };
    }

    const openMins = toMinutes(dayAvail.startTime);
    const closeMins = toMinutes(dayAvail.endTime);
    const duration = Math.max(15, Number(defaultDiningMinutes) || 90);
    const lastStartMins = closeMins - duration;

    const slots = [];
    for (let m = openMins; m <= lastStartMins; m += 30) {
        const isPastToday =
            reservationDate === nowInVn.dateStr && m <= nowInVn.minutesOfDay;
        slots.push({
            time: minutesToTime(m),
            available: !isPastToday
        });
    }

    return {
        hasSchedule: true,
        isDayOff: false,
        openWindow: {
            startTime: String(dayAvail.startTime).slice(0, 5),
            endTime: String(dayAvail.endTime).slice(0, 5)
        },
        slots
    };
}
