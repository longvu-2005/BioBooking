const availabilityService = require("../services/availabilityService");

const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const toMinutes = (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
};

const getAvailabilities = async (req, res, next) => {
    try {
        const availabilities = await availabilityService.getMyAvailabilities(
            req.user.id,
            req.user.role,
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            data: { availabilities }
        });
    } catch (error) {
        return next(error);
    }
};

const updateAvailabilities = async (req, res, next) => {
    try {
        const { availabilities } = req.body || {};

        if (!Array.isArray(availabilities) || availabilities.length === 0 || availabilities.length > 7) {
            return res.status(400).json({
                success: false,
                message: "Danh sách khung giờ hoạt động không hợp lệ."
            });
        }

        const seenDays = new Set();
        const normalized = [];

        for (const item of availabilities) {
            const day = Number(item?.dayOfWeek);
            if (!Number.isInteger(day) || day < 0 || day > 6) {
                return res.status(400).json({
                    success: false,
                    message: "dayOfWeek phải là số nguyên từ 0 đến 6."
                });
            }

            if (seenDays.has(day)) {
                return res.status(400).json({
                    success: false,
                    message: `Trùng ngày trong tuần (dayOfWeek = ${day}).`
                });
            }
            seenDays.add(day);

            const isDayOff = Boolean(item.isDayOff);
            const startTime = typeof item.startTime === "string" ? item.startTime.trim() : "09:00";
            const endTime = typeof item.endTime === "string" ? item.endTime.trim() : "18:00";
            const slotInterval = Number(item.slotInterval ?? 60);

            if (!TIME_REGEX.test(startTime) || !TIME_REGEX.test(endTime)) {
                return res.status(400).json({
                    success: false,
                    message: "Định dạng giờ phải là HH:mm (ví dụ: 09:00)."
                });
            }

            if (!isDayOff && toMinutes(endTime) <= toMinutes(startTime)) {
                return res.status(400).json({
                    success: false,
                    message: `Giờ đóng cửa phải lớn hơn giờ mở cửa (dayOfWeek = ${day}).`
                });
            }

            if (!Number.isInteger(slotInterval) || slotInterval <= 0 || slotInterval > 480) {
                return res.status(400).json({
                    success: false,
                    message: "Khoảng cách slot (slotInterval) phải là số nguyên từ 1 đến 480 phút."
                });
            }

            normalized.push({
                dayOfWeek: day,
                startTime,
                endTime,
                slotInterval,
                isDayOff
            });
        }

        const updated = await availabilityService.upsertMyAvailabilities(
            req.user.id,
            req.user.role,
            normalized,
            req.requestedProfileId ?? null
        );

        return res.status(200).json({
            success: true,
            message: "Cập nhật khung giờ hoạt động thành công.",
            data: { availabilities: updated }
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    getAvailabilities,
    updateAvailabilities
};
