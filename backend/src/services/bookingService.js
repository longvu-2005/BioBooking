const { sql, getPool } = require("../config/database");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const VALID_TRANSITIONS = {
    pending: ["confirmed", "cancelled"],
    confirmed: ["completed", "cancelled"],
    completed: [],
    cancelled: []
};

const createHttpError = (statusCode, message, field = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    if (field) error.field = field;
    return error;
};

const toMinutes = (hhmm) => {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
};

const minutesToTime = (totalMins) => {
    const h = String(Math.floor(totalMins / 60)).padStart(2, "0");
    const m = String(totalMins % 60).padStart(2, "0");
    return `${h}:${m}`;
};

const formatDateOnly = (value) => {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return String(value).slice(0, 10);
};

const formatTimeOnly = (value) => {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString().slice(11, 16);
    return String(value).slice(0, 5);
};

const getTodayLocalDateStr = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
};

const getDayOfWeekFromDateStr = (dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(y, m - 1, d).getDay();
};

const getOwnerProfileId = async (pool, accountId, userRole) => {
    if (userRole !== "owner") {
        throw createHttpError(403, "Chỉ tài khoản chủ tiệm (owner) mới được quản lý lịch hẹn.");
    }
    const result = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query("SELECT Id FROM dbo.Profiles WHERE AccountId = @AccountId");

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Chưa có Profile cửa hàng.");
    }
    return result.recordset[0].Id;
};

const formatBooking = (row) => ({
    id: row.Id,
    profileId: row.ProfileId,
    serviceId: row.ServiceId,
    serviceName: row.ServiceName || null,
    customerName: row.CustomerName,
    customerPhone: row.CustomerPhone,
    customerNote: row.CustomerNote ?? null,
    bookingDate: formatDateOnly(row.BookingDate),
    startTime: formatTimeOnly(row.StartTime),
    totalPrice: Number(row.TotalPrice),
    durationMinutes: Number(row.DurationMinutes),
    status: row.Status,
    createdAt: row.CreatedAt
});

const getAvailableSlots = async (profileId, serviceId, bookingDate) => {
    if (!UUID_REGEX.test(String(serviceId || ""))) {
        throw createHttpError(400, "ServiceId không hợp lệ.", "serviceId");
    }
    if (!DATE_REGEX.test(String(bookingDate || ""))) {
        throw createHttpError(400, "Ngày đặt lịch phải có định dạng YYYY-MM-DD.", "bookingDate");
    }

    const todayStr = getTodayLocalDateStr();
    if (bookingDate < todayStr) {
        return { isDayOff: true, availableSlots: [] };
    }

    const pool = await getPool();

    const svcResult = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, serviceId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query("SELECT Id, Price, DurationMinutes, IsActive FROM dbo.Services WHERE Id = @Id AND ProfileId = @ProfileId");

    if (svcResult.recordset.length === 0 || !svcResult.recordset[0].IsActive) {
        throw createHttpError(404, "Dịch vụ không tồn tại hoặc đã ngừng phục vụ.", "serviceId");
    }

    const serviceDuration = Number(svcResult.recordset[0].DurationMinutes);
    const dayOfWeek = getDayOfWeekFromDateStr(bookingDate);

    const availResult = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("DayOfWeek", sql.TinyInt, dayOfWeek)
        .query("SELECT StartTime, EndTime, SlotInterval, IsDayOff FROM dbo.Availabilities WHERE ProfileId = @ProfileId AND DayOfWeek = @DayOfWeek");

    if (availResult.recordset.length === 0 || availResult.recordset[0].IsDayOff) {
        return { isDayOff: true, availableSlots: [] };
    }

    const avail = availResult.recordset[0];
    const openMins = toMinutes(formatTimeOnly(avail.StartTime));
    const closeMins = toMinutes(formatTimeOnly(avail.EndTime));
    const interval = Number(avail.SlotInterval);

    const bookingsResult = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("BookingDate", sql.Date, bookingDate)
        .query(`
            SELECT StartTime, DurationMinutes
            FROM dbo.Bookings
            WHERE ProfileId = @ProfileId
              AND BookingDate = @BookingDate
              AND Status IN ('pending', 'confirmed')
        `);

    const occupiedRanges = bookingsResult.recordset.map((b) => {
        const start = toMinutes(formatTimeOnly(b.StartTime));
        return { start, end: start + Number(b.DurationMinutes) };
    });

    const now = new Date();
    const currentMinutesToday = bookingDate === todayStr ? now.getHours() * 60 + now.getMinutes() : -1;

    const availableSlots = [];
    for (let slotStart = openMins; slotStart + serviceDuration <= closeMins; slotStart += interval) {
        if (bookingDate === todayStr && slotStart <= currentMinutesToday) {
            continue;
        }
        const slotEnd = slotStart + serviceDuration;
        const hasOverlap = occupiedRanges.some(
            (range) => slotStart < range.end && slotEnd > range.start
        );
        if (!hasOverlap) {
            availableSlots.push(minutesToTime(slotStart));
        }
    }

    return { isDayOff: false, availableSlots };
};

const createBookingForProfile = async (profileId, payload) => {
    const { serviceId, customerName, customerPhone, customerNote, bookingDate, startTime } = payload;

    if (!UUID_REGEX.test(String(serviceId || ""))) {
        throw createHttpError(400, "Dịch vụ không hợp lệ.", "serviceId");
    }
    if (!DATE_REGEX.test(String(bookingDate || ""))) {
        throw createHttpError(400, "Ngày đặt lịch không hợp lệ (YYYY-MM-DD).", "bookingDate");
    }
    if (!TIME_REGEX.test(String(startTime || ""))) {
        throw createHttpError(400, "Giờ đặt lịch không hợp lệ (HH:mm).", "startTime");
    }

    const todayStr = getTodayLocalDateStr();
    if (bookingDate < todayStr) {
        throw createHttpError(400, "Không thể đặt lịch cho ngày trong quá khứ.", "bookingDate");
    }

    const trimmedName = typeof customerName === "string" ? customerName.trim() : "";
    const trimmedPhone = typeof customerPhone === "string" ? customerPhone.trim() : "";
    const trimmedNote = typeof customerNote === "string" && customerNote.trim() ? customerNote.trim() : null;

    if (!trimmedName || trimmedName.length > 150) {
        throw createHttpError(400, "Vui lòng nhập tên khách hàng (tối đa 150 ký tự).", "customerName");
    }
    if (!/^[0-9+\-\s().]{8,20}$/.test(trimmedPhone)) {
        throw createHttpError(400, "Số điện thoại phải từ 8 đến 20 ký tự.", "customerPhone");
    }
    if (trimmedNote && trimmedNote.length > 1000) {
        throw createHttpError(400, "Ghi chú tối đa 1000 ký tự.", "customerNote");
    }

    const pool = await getPool();
    const transaction = new sql.Transaction(pool);
    let started = false;

    try {
        await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
        started = true;

        const svcRes = await new sql.Request(transaction)
            .input("Id", sql.UniqueIdentifier, serviceId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query("SELECT Id, Name, Price, DurationMinutes, IsActive FROM dbo.Services WHERE Id = @Id AND ProfileId = @ProfileId");

        if (svcRes.recordset.length === 0 || !svcRes.recordset[0].IsActive) {
            throw createHttpError(404, "Dịch vụ không tồn tại hoặc đã ngừng phục vụ.", "serviceId");
        }

        const service = svcRes.recordset[0];
        const slotStart = toMinutes(startTime);
        const slotEnd = slotStart + Number(service.DurationMinutes);
        const dayOfWeek = getDayOfWeekFromDateStr(bookingDate);

        const availRes = await new sql.Request(transaction)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("DayOfWeek", sql.TinyInt, dayOfWeek)
            .query("SELECT StartTime, EndTime, IsDayOff FROM dbo.Availabilities WHERE ProfileId = @ProfileId AND DayOfWeek = @DayOfWeek");

        if (availRes.recordset.length === 0 || availRes.recordset[0].IsDayOff) {
            throw createHttpError(400, "Cửa hàng không mở cửa vào ngày đã chọn.", "bookingDate");
        }

        const openMins = toMinutes(formatTimeOnly(availRes.recordset[0].StartTime));
        const closeMins = toMinutes(formatTimeOnly(availRes.recordset[0].EndTime));

        if (slotStart < openMins || slotEnd > closeMins) {
            throw createHttpError(400, "Khung giờ nằm ngoài thời gian hoạt động của cửa hàng.", "startTime");
        }

        const existingBookings = await new sql.Request(transaction)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("BookingDate", sql.Date, bookingDate)
            .query(`
                SELECT StartTime, DurationMinutes
                FROM dbo.Bookings WITH (UPDLOCK, HOLDLOCK)
                WHERE ProfileId = @ProfileId
                  AND BookingDate = @BookingDate
                  AND Status IN ('pending', 'confirmed')
            `);

        const hasConflict = existingBookings.recordset.some((b) => {
            const bStart = toMinutes(formatTimeOnly(b.StartTime));
            const bEnd = bStart + Number(b.DurationMinutes);
            return slotStart < bEnd && slotEnd > bStart;
        });

        if (hasConflict) {
            throw createHttpError(409, "Khung giờ này đã có lịch đặt. Vui lòng chọn khung giờ khác.", "startTime");
        }

        const insertRes = await new sql.Request(transaction)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("ServiceId", sql.UniqueIdentifier, service.Id)
            .input("CustomerName", sql.NVarChar(150), trimmedName)
            .input("CustomerPhone", sql.VarChar(20), trimmedPhone)
            .input("CustomerNote", sql.NVarChar(1000), trimmedNote)
            .input("BookingDate", sql.Date, bookingDate)
            .input("StartTime", sql.VarChar(8), `${startTime}:00`)
            .input("TotalPrice", sql.Int, Number(service.Price))
            .input("DurationMinutes", sql.Int, Number(service.DurationMinutes))
            .query(`
                INSERT INTO dbo.Bookings (
                    ProfileId, ServiceId, CustomerName, CustomerPhone, CustomerNote,
                    BookingDate, StartTime, TotalPrice, DurationMinutes, Status
                )
                OUTPUT
                    INSERTED.Id, INSERTED.ProfileId, INSERTED.ServiceId,
                    INSERTED.CustomerName, INSERTED.CustomerPhone, INSERTED.CustomerNote,
                    INSERTED.BookingDate, INSERTED.StartTime, INSERTED.TotalPrice,
                    INSERTED.DurationMinutes, INSERTED.Status, INSERTED.CreatedAt
                VALUES (
                    @ProfileId, @ServiceId, @CustomerName, @CustomerPhone, @CustomerNote,
                    @BookingDate, CAST(@StartTime AS TIME), @TotalPrice, @DurationMinutes, 'pending'
                )
            `);

        await transaction.commit();
        started = false;

        return formatBooking({
            ...insertRes.recordset[0],
            ServiceName: service.Name
        });
    } catch (error) {
        if (started) {
            try {
                await transaction.rollback();
            } catch (rbErr) {
                console.error("Booking transaction rollback failed:", rbErr.message);
            }
        }
        throw error;
    }
};

const listOwnerBookings = async (accountId, userRole, { status = "all", date = "", search = "" } = {}) => {
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole);

    const request = pool.request().input("ProfileId", sql.UniqueIdentifier, profileId);
    const conditions = ["b.ProfileId = @ProfileId"];

    if (["pending", "confirmed", "completed", "cancelled"].includes(status)) {
        request.input("Status", sql.VarChar(20), status);
        conditions.push("b.Status = @Status");
    }

    if (DATE_REGEX.test(String(date || "").trim())) {
        request.input("BookingDate", sql.Date, date.trim());
        conditions.push("b.BookingDate = @BookingDate");
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch) {
        request.input("Search", sql.NVarChar(150), `%${trimmedSearch}%`);
        conditions.push("(b.CustomerName LIKE @Search OR b.CustomerPhone LIKE @Search)");
    }

    const result = await request.query(`
        SELECT
            b.Id, b.ProfileId, b.ServiceId, s.Name AS ServiceName,
            b.CustomerName, b.CustomerPhone, b.CustomerNote,
            b.BookingDate, b.StartTime, b.TotalPrice, b.DurationMinutes, b.Status, b.CreatedAt
        FROM dbo.Bookings b
        INNER JOIN dbo.Services s ON b.ServiceId = s.Id AND b.ProfileId = s.ProfileId
        WHERE ${conditions.join(" AND ")}
        ORDER BY b.BookingDate DESC, b.StartTime DESC, b.CreatedAt DESC
    `);

    return result.recordset.map(formatBooking);
};

const updateBookingStatus = async (accountId, userRole, bookingId, nextStatus) => {
    if (!UUID_REGEX.test(String(bookingId || ""))) {
        throw createHttpError(400, "ID lịch hẹn không hợp lệ.");
    }
    if (!["confirmed", "completed", "cancelled"].includes(nextStatus)) {
        throw createHttpError(400, "Trạng thái cập nhật không hợp lệ.");
    }

    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole);

    const existing = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, bookingId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT b.Id, b.Status, s.Name AS ServiceName
            FROM dbo.Bookings b
            INNER JOIN dbo.Services s ON b.ServiceId = s.Id AND b.ProfileId = s.ProfileId
            WHERE b.Id = @Id AND b.ProfileId = @ProfileId
        `);

    if (existing.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy lịch hẹn.");
    }

    const current = existing.recordset[0];
    const allowedNext = VALID_TRANSITIONS[current.Status] || [];

    if (!allowedNext.includes(nextStatus)) {
        throw createHttpError(
            400,
            `Không thể chuyển trạng thái lịch hẹn từ "${current.Status}" sang "${nextStatus}".`
        );
    }

    const updated = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, bookingId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("Status", sql.VarChar(20), nextStatus)
        .query(`
            UPDATE dbo.Bookings
            SET Status = @Status
            OUTPUT
                INSERTED.Id, INSERTED.ProfileId, INSERTED.ServiceId,
                INSERTED.CustomerName, INSERTED.CustomerPhone, INSERTED.CustomerNote,
                INSERTED.BookingDate, INSERTED.StartTime, INSERTED.TotalPrice,
                INSERTED.DurationMinutes, INSERTED.Status, INSERTED.CreatedAt
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    return formatBooking({
        ...updated.recordset[0],
        ServiceName: current.ServiceName
    });
};

module.exports = {
    getAvailableSlots,
    createBookingForProfile,
    listOwnerBookings,
    updateBookingStatus
};
