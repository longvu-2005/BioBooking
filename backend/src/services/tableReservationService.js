const { sql, getPool } = require("../config/database");
const { normalizeBusinessType, resolveEffectiveModules } = require("../config/businessModules");
const {
    getMultiBusinessSchemaCapabilities,
    fetchProfileModuleRows
} = require("./profileService");
const {
    DEFAULT_RESTAURANT_SETTINGS,
    getOwnerRestaurantContext,
    createHttpError
} = require("../utils/restaurantValidator");
const { allocateTablesForReservation, hasTimeOverlap } = require("../utils/tableAllocationEngine");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s().]{8,20}$/;
const BUSINESS_TIMEZONE = "Asia/Ho_Chi_Minh";
const ALLOWED_RESERVATION_STATUSES = Object.freeze([
    "pending",
    "confirmed",
    "rejected",
    "cancelled",
    "completed",
    "no_show"
]);

const hoChiMinhDateTimeFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: BUSINESS_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
});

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

const isValidCalendarDate = (dateStr) => {
    if (typeof dateStr !== "string" || !DATE_REGEX.test(dateStr)) return false;
    const [y, m, d] = dateStr.split("-").map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31) return false;
    const utcDate = new Date(Date.UTC(y, m - 1, d));
    return (
        utcDate.getUTCFullYear() === y &&
        utcDate.getUTCMonth() === m - 1 &&
        utcDate.getUTCDate() === d
    );
};

const getNowInHoChiMinh = (referenceDate = new Date()) => {
    const parts = hoChiMinhDateTimeFormatter.formatToParts(referenceDate);
    const map = {};
    for (const part of parts) {
        if (part.type !== "literal") map[part.type] = part.value;
    }
    const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
    const minute = Number(map.minute);
    return {
        dateStr: `${map.year}-${map.month}-${map.day}`,
        minutesOfDay: hour * 60 + minute
    };
};

const getDayOfWeekFromDateStr = (dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

const formatReservation = (row, assignedTables = []) => ({
    id: String(row.Id).toLowerCase(),
    profileId: String(row.ProfileId).toLowerCase(),
    customerName: row.CustomerName,
    customerPhone: row.CustomerPhone,
    customerEmail: row.CustomerEmail ?? null,
    reservationDate: formatDateOnly(row.ReservationDate),
    startTime: formatTimeOnly(row.StartTime),
    endTime: formatTimeOnly(row.EndTime),
    durationMinutes: Number(row.DurationMinutes),
    partySize: Number(row.PartySize),
    areaPreference: row.AreaPreference ?? null,
    customerNote: row.CustomerNote ?? null,
    status: row.Status,
    ownerNote: row.OwnerNote ?? null,
    assignedTables: assignedTables.map((t) => ({
        id: String(t.TableId || t.Id || t.id).toLowerCase(),
        tableCode: t.TableCode || t.tableCode,
        tableName: t.TableName ?? t.tableName ?? null,
        areaName: t.AreaName ?? t.areaName ?? null,
        capacity: Number(t.Capacity ?? t.capacity)
    })),
    createdAt: row.CreatedAt,
    updatedAt: row.UpdatedAt,
    confirmedAt: row.ConfirmedAt ?? null,
    cancelledAt: row.CancelledAt ?? null
});

const resolvePublicRestaurantBySlug = async (pool, rawSlug) => {
    const normalizedSlug = String(rawSlug || "").trim().toLowerCase();
    if (!normalizedSlug) {
        throw createHttpError(404, "Không tìm thấy trang nhà hàng.");
    }

    const schema = await getMultiBusinessSchemaCapabilities(pool);
    const profRes = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .query(`
            SELECT p.Id, p.Slug, p.ShopName, p.ThemeColor${schema.hasBusinessType ? ", p.BusinessType" : ""}
            FROM dbo.Profiles p
            INNER JOIN dbo.Accounts a ON p.AccountId = a.Id
            WHERE LOWER(p.Slug) = @Slug AND a.IsActive = 1
        `);

    if (profRes.recordset.length === 0) {
        throw createHttpError(404, "Trang cửa hàng không tồn tại hoặc tạm ngưng hoạt động.");
    }

    const profile = profRes.recordset[0];
    const businessType = normalizeBusinessType(profile.BusinessType);
    if (!["restaurant", "cafe"].includes(businessType)) {
        throw createHttpError(404, "Cửa hàng không hỗ trợ đặt bàn.");
    }

    const moduleRows = await fetchProfileModuleRows(pool, profile.Id, schema);
    const enabledModules = resolveEffectiveModules(businessType, moduleRows);
    if (!enabledModules.includes("table_reservation")) {
        throw createHttpError(404, "Cửa hàng chưa bật tính năng đặt bàn.");
    }

    return { profile, businessType };
};

const loadEffectiveSettings = async (runner, profileId, lock = false) => {
    const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const res = await req
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT ApprovalMode, DefaultDiningMinutes, AllowTableCombine, MaxPartySize
            FROM dbo.RestaurantSettings ${lock ? "WITH (HOLDLOCK)" : ""}
            WHERE ProfileId = @ProfileId
        `);
    const row = res.recordset[0];
    if (!row) {
        return { ...DEFAULT_RESTAURANT_SETTINGS };
    }
    return {
        approvalMode: row.ApprovalMode,
        defaultDiningMinutes: Number(row.DefaultDiningMinutes),
        allowTableCombine: Boolean(row.AllowTableCombine),
        maxPartySize: Number(row.MaxPartySize)
    };
};

const validateOpeningHoursAndWindow = async (
    runner,
    profileId,
    reservationDate,
    startTime,
    durationMinutes,
    nowInVn
) => {
    if (reservationDate < nowInVn.dateStr) {
        throw createHttpError(400, "Không thể đặt bàn cho ngày trong quá khứ.", "reservationDate");
    }

    const startMins = toMinutes(startTime);
    if (reservationDate === nowInVn.dateStr && startMins <= nowInVn.minutesOfDay) {
        throw createHttpError(400, "Không thể đặt bàn cho khung giờ đã qua trong ngày hôm nay.", "startTime");
    }

    const endMins = startMins + Number(durationMinutes);
    if (endMins >= 1440) {
        throw createHttpError(400, "Thời gian kết thúc dự kiến vượt quá 23:59 trong ngày.", "startTime");
    }

    const dayOfWeek = getDayOfWeekFromDateStr(reservationDate);
    const req = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const availRes = await req
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("DayOfWeek", sql.TinyInt, dayOfWeek)
        .query(`
            SELECT StartTime, EndTime, IsDayOff
            FROM dbo.Availabilities
            WHERE ProfileId = @ProfileId AND DayOfWeek = @DayOfWeek
        `);

    if (availRes.recordset.length === 0 || availRes.recordset[0].IsDayOff) {
        throw createHttpError(400, "Cửa hàng nghỉ hoặc không mở cửa vào ngày đã chọn.", "reservationDate");
    }

    const avail = availRes.recordset[0];
    const openMins = toMinutes(formatTimeOnly(avail.StartTime));
    const closeMins = toMinutes(formatTimeOnly(avail.EndTime));

    if (startMins < openMins || endMins > closeMins) {
        throw createHttpError(
            400,
            `Khung giờ đặt bàn phải nằm trong giờ mở cửa (${formatTimeOnly(avail.StartTime)} – ${formatTimeOnly(avail.EndTime)}).`,
            "startTime"
        );
    }

    return {
        startMins,
        endMins,
        endTime: minutesToTime(endMins)
    };
};

const getPublicReservationOptionsBySlug = async (rawSlug) => {
    const pool = await getPool();
    const { profile, businessType } = await resolvePublicRestaurantBySlug(pool, rawSlug);

    const [settings, availRes, tablesRes] = await Promise.all([
        loadEffectiveSettings(pool, profile.Id),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .query(`
                SELECT DayOfWeek, StartTime, EndTime, IsDayOff
                FROM dbo.Availabilities
                WHERE ProfileId = @ProfileId
                ORDER BY DayOfWeek ASC
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .query(`
                SELECT DISTINCT AreaName
                FROM dbo.RestaurantTables
                WHERE ProfileId = @ProfileId AND Status = 'active' AND AreaName IS NOT NULL
            `)
    ]);

    return {
        profile: {
            slug: profile.Slug,
            shopName: profile.ShopName,
            businessType
        },
        settings: {
            approvalMode: settings.approvalMode,
            defaultDiningMinutes: settings.defaultDiningMinutes,
            allowTableCombine: settings.allowTableCombine,
            maxPartySize: settings.maxPartySize
        },
        availabilities: availRes.recordset.map((a) => ({
            dayOfWeek: Number(a.DayOfWeek),
            startTime: formatTimeOnly(a.StartTime),
            endTime: formatTimeOnly(a.EndTime),
            isDayOff: Boolean(a.IsDayOff)
        })),
        areas: tablesRes.recordset.map((r) => r.AreaName).filter(Boolean)
    };
};

const validatePublicReservationPayload = (payload = {}) => {
    const {
        customerName,
        customerPhone,
        customerEmail,
        reservationDate,
        startTime,
        partySize,
        areaPreference,
        customerNote
    } = payload;

    const trimmedName = typeof customerName === "string" ? customerName.trim() : "";
    if (!trimmedName || trimmedName.length > 150) {
        throw createHttpError(400, "Vui lòng nhập họ tên khách hàng (tối đa 150 ký tự).", "customerName");
    }

    const trimmedPhone = typeof customerPhone === "string" ? customerPhone.trim() : "";
    if (!PHONE_REGEX.test(trimmedPhone)) {
        throw createHttpError(400, "Số điện thoại phải từ 8 đến 20 ký tự hợp lệ.", "customerPhone");
    }

    let normalizedEmail = null;
    if (customerEmail !== undefined && customerEmail !== null && customerEmail !== "") {
        if (typeof customerEmail !== "string" || customerEmail.trim().length > 255 || !EMAIL_REGEX.test(customerEmail.trim())) {
            throw createHttpError(400, "Email không hợp lệ.", "customerEmail");
        }
        normalizedEmail = customerEmail.trim().toLowerCase();
    }

    if (!isValidCalendarDate(String(reservationDate || ""))) {
        throw createHttpError(400, "Ngày đặt bàn không hợp lệ (YYYY-MM-DD).", "reservationDate");
    }

    if (!TIME_REGEX.test(String(startTime || ""))) {
        throw createHttpError(400, "Giờ đến không hợp lệ (HH:mm).", "startTime");
    }

    const parsedParty = Number(partySize);
    if (!Number.isInteger(parsedParty) || parsedParty < 1) {
        throw createHttpError(400, "Số lượng khách phải là số nguyên >= 1.", "partySize");
    }

    let normalizedArea = null;
    if (areaPreference !== undefined && areaPreference !== null && areaPreference !== "") {
        if (typeof areaPreference !== "string" || areaPreference.trim().length > 100) {
            throw createHttpError(400, "Khu vực ưu tiên tối đa 100 ký tự.", "areaPreference");
        }
        normalizedArea = areaPreference.trim() || null;
    }

    let normalizedNote = null;
    if (customerNote !== undefined && customerNote !== null && customerNote !== "") {
        if (typeof customerNote !== "string" || customerNote.trim().length > 1000) {
            throw createHttpError(400, "Ghi chú tối đa 1000 ký tự.", "customerNote");
        }
        normalizedNote = customerNote.trim() || null;
    }

    return {
        customerName: trimmedName,
        customerPhone: trimmedPhone,
        customerEmail: normalizedEmail,
        reservationDate: String(reservationDate),
        startTime: String(startTime),
        partySize: parsedParty,
        areaPreference: normalizedArea,
        customerNote: normalizedNote
    };
};

const findAndAllocateTablesInTx = async (
    runner,
    profileId,
    reservationDate,
    startMins,
    endMins,
    partySize,
    settings,
    areaPreference,
    useLock
) => {
    const tablesReq = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const tablesRes = await tablesReq
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT Id, TableCode, TableName, AreaName, Capacity, AllowCombine, Status, SortOrder
            FROM dbo.RestaurantTables ${useLock ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
            WHERE ProfileId = @ProfileId
            ORDER BY Id ASC
        `);

    const occReq = typeof runner.request === "function" ? runner.request() : new sql.Request(runner);
    const occRes = await occReq
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("ReservationDate", sql.Date, reservationDate)
        .query(`
            SELECT r.StartTime, r.EndTime, rt.TableId
            FROM dbo.TableReservations r ${useLock ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
            INNER JOIN dbo.TableReservationTables rt
                ON rt.ReservationId = r.Id AND rt.ProfileId = r.ProfileId
            WHERE r.ProfileId = @ProfileId
              AND r.ReservationDate = @ReservationDate
              AND r.Status = 'confirmed'
        `);

    const occupiedTableIds = new Set();
    for (const row of occRes.recordset) {
        const existStart = toMinutes(formatTimeOnly(row.StartTime));
        const existEnd = toMinutes(formatTimeOnly(row.EndTime));
        if (hasTimeOverlap(startMins, endMins, existStart, existEnd)) {
            occupiedTableIds.add(String(row.TableId).toLowerCase());
        }
    }

    return allocateTablesForReservation({
        tables: tablesRes.recordset,
        occupiedTableIds,
        partySize,
        allowTableCombine: settings.allowTableCombine,
        areaPreference
    });
};

const createPublicReservationBySlug = async (rawSlug, payload) => {
    const data = validatePublicReservationPayload(payload);
    const pool = await getPool();
    const { profile } = await resolvePublicRestaurantBySlug(pool, rawSlug);

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
            txBegun = true;
        }

        // Fixed lock order: Profiles -> RestaurantSettings -> RestaurantTables -> TableReservations
        const lockProfRes = await getRequest()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .query(`
                SELECT Id
                FROM dbo.Profiles ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @ProfileId
            `);
        if (lockProfRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy cửa hàng.");
        }

        const settings = await loadEffectiveSettings(transaction || pool, profile.Id, Boolean(transaction));
        if (data.partySize > settings.maxPartySize) {
            throw createHttpError(
                400,
                `Số lượng khách tối đa mỗi lượt đặt là ${settings.maxPartySize} người.`,
                "partySize"
            );
        }

        const nowInVn = getNowInHoChiMinh();
        const { startMins, endMins, endTime } = await validateOpeningHoursAndWindow(
            transaction || pool,
            profile.Id,
            data.reservationDate,
            data.startTime,
            settings.defaultDiningMinutes,
            nowInVn
        );

        let initialStatus = "pending";
        let allocatedTables = [];

        if (settings.approvalMode === "AUTO_APPROVE") {
            const alloc = await findAndAllocateTablesInTx(
                transaction || pool,
                profile.Id,
                data.reservationDate,
                startMins,
                endMins,
                data.partySize,
                settings,
                data.areaPreference,
                Boolean(transaction)
            );
            if (!alloc.allocated) {
                throw createHttpError(
                    409,
                    "Hiện không còn bàn phù hợp cho khung giờ và số lượng khách đã chọn.",
                    "startTime",
                    "NO_AVAILABLE_TABLE"
                );
            }
            initialStatus = "confirmed";
            allocatedTables = alloc.tables;
        }

        const insRes = await getRequest()
            .input("ProfileId", sql.UniqueIdentifier, profile.Id)
            .input("CustomerName", sql.NVarChar(150), data.customerName)
            .input("CustomerPhone", sql.NVarChar(30), data.customerPhone)
            .input("CustomerEmail", sql.NVarChar(255), data.customerEmail)
            .input("ReservationDate", sql.Date, data.reservationDate)
            .input("StartTime", sql.VarChar(8), `${data.startTime}:00`)
            .input("EndTime", sql.VarChar(8), `${endTime}:00`)
            .input("DurationMinutes", sql.Int, settings.defaultDiningMinutes)
            .input("PartySize", sql.Int, data.partySize)
            .input("AreaPreference", sql.NVarChar(100), data.areaPreference)
            .input("CustomerNote", sql.NVarChar(1000), data.customerNote)
            .input("Status", sql.VarChar(30), initialStatus)
            .query(`
                INSERT INTO dbo.TableReservations (
                    ProfileId, CustomerName, CustomerPhone, CustomerEmail,
                    ReservationDate, StartTime, EndTime, DurationMinutes,
                    PartySize, AreaPreference, CustomerNote, Status, ConfirmedAt
                )
                OUTPUT
                    INSERTED.Id, INSERTED.ProfileId, INSERTED.CustomerName, INSERTED.CustomerPhone,
                    INSERTED.CustomerEmail, INSERTED.ReservationDate, INSERTED.StartTime,
                    INSERTED.EndTime, INSERTED.DurationMinutes, INSERTED.PartySize,
                    INSERTED.AreaPreference, INSERTED.CustomerNote, INSERTED.Status,
                    INSERTED.OwnerNote, INSERTED.CreatedAt, INSERTED.UpdatedAt,
                    INSERTED.ConfirmedAt, INSERTED.CancelledAt
                VALUES (
                    @ProfileId, @CustomerName, @CustomerPhone, @CustomerEmail,
                    @ReservationDate, CAST(@StartTime AS TIME), CAST(@EndTime AS TIME),
                    @DurationMinutes, @PartySize, @AreaPreference, @CustomerNote, @Status,
                    ${initialStatus === "confirmed" ? "SYSUTCDATETIME()" : "NULL"}
                )
            `);

        const createdRow = insRes.recordset[0];

        if (initialStatus === "confirmed") {
            for (const table of allocatedTables) {
                await getRequest()
                    .input("ReservationId", sql.UniqueIdentifier, createdRow.Id)
                    .input("TableId", sql.UniqueIdentifier, table.id)
                    .input("ProfileId", sql.UniqueIdentifier, profile.Id)
                    .query(`
                        INSERT INTO dbo.TableReservationTables (ReservationId, TableId, ProfileId)
                        VALUES (@ReservationId, @TableId, @ProfileId)
                    `);
            }
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatReservation(createdRow, allocatedTables);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        throw error;
    }
};

const fetchAssignedTablesMap = async (pool, profileId, reservationIds) => {
    const map = new Map();
    if (!reservationIds || reservationIds.length === 0) return map;

    const req = pool.request().input("ProfileId", sql.UniqueIdentifier, profileId);
    const placeholders = reservationIds.map((id, idx) => {
        const name = `ResId${idx}`;
        req.input(name, sql.UniqueIdentifier, id);
        return `@${name}`;
    });

    const res = await req.query(`
        SELECT rt.ReservationId, rt.TableId, t.TableCode, t.TableName, t.AreaName, t.Capacity
        FROM dbo.TableReservationTables rt
        INNER JOIN dbo.RestaurantTables t ON t.Id = rt.TableId AND t.ProfileId = rt.ProfileId
        WHERE rt.ProfileId = @ProfileId AND rt.ReservationId IN (${placeholders.join(", ")})
        ORDER BY t.SortOrder ASC, t.TableCode ASC
    `);

    for (const row of res.recordset) {
        const key = String(row.ReservationId).toLowerCase();
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(row);
    }
    return map;
};

const DEFAULT_RESERVATIONS_LIMIT = 20;
const MAX_RESERVATIONS_LIMIT = 100;
const MAX_SCHEDULE_RANGE_DAYS = 31;

const parsePositiveIntParam = (value, fieldName, defaultValue, maxValue = null) => {
    if (value === undefined || value === null || value === "") {
        return defaultValue;
    }
    const str = String(value).trim();
    if (!/^\d+$/.test(str)) {
        throw createHttpError(400, `Tham số ${fieldName} không hợp lệ.`, fieldName);
    }
    const num = Number(str);
    if (!Number.isSafeInteger(num) || num < 1) {
        throw createHttpError(400, `Tham số ${fieldName} phải lớn hơn hoặc bằng 1.`, fieldName);
    }
    if (maxValue !== null && num > maxValue) {
        throw createHttpError(
            400,
            `Tham số ${fieldName} không được vượt quá ${maxValue}.`,
            fieldName
        );
    }
    return num;
};

const resolveScheduleDateRange = ({ date, startDate, endDate } = {}) => {
    const rawDate = typeof date === "string" ? date.trim() : "";
    const rawStart = typeof startDate === "string" ? startDate.trim() : "";
    const rawEnd = typeof endDate === "string" ? endDate.trim() : "";

    let resolvedStart = "";
    let resolvedEnd = "";

    if (rawDate) {
        if (!isValidCalendarDate(rawDate)) {
            throw createHttpError(400, "Ngày lịch đặt bàn không hợp lệ (YYYY-MM-DD).", "date");
        }
        resolvedStart = rawDate;
        resolvedEnd = rawDate;
    } else if (rawStart || rawEnd) {
        if (rawStart && !isValidCalendarDate(rawStart)) {
            throw createHttpError(400, "Ngày bắt đầu không hợp lệ (YYYY-MM-DD).", "startDate");
        }
        if (rawEnd && !isValidCalendarDate(rawEnd)) {
            throw createHttpError(400, "Ngày kết thúc không hợp lệ (YYYY-MM-DD).", "endDate");
        }
        if (!rawStart && rawEnd) {
            throw createHttpError(400, "Vui lòng cung cấp ngày bắt đầu (startDate).", "startDate");
        }
        resolvedStart = rawStart;
        resolvedEnd = rawEnd || rawStart;
    } else {
        const today = getNowInHoChiMinh().dateStr;
        resolvedStart = today;
        resolvedEnd = today;
    }

    if (resolvedStart > resolvedEnd) {
        throw createHttpError(
            400,
            "Ngày bắt đầu không được lớn hơn ngày kết thúc.",
            "startDate"
        );
    }

    const startMs = Date.parse(`${resolvedStart}T00:00:00Z`);
    const endMs = Date.parse(`${resolvedEnd}T00:00:00Z`);
    const days = Math.floor((endMs - startMs) / 86400000) + 1;
    if (days > MAX_SCHEDULE_RANGE_DAYS) {
        throw createHttpError(
            400,
            `Khoảng ngày lịch đặt bàn tối đa là ${MAX_SCHEDULE_RANGE_DAYS} ngày.`,
            "endDate"
        );
    }

    return { startDate: resolvedStart, endDate: resolvedEnd, days };
};

const listOwnerReservations = async (
    accountId,
    userRole,
    { status = "all", date = "", search = "", page, limit } = {},
    requestedProfileId = null
) => {
    const parsedPage = parsePositiveIntParam(page, "page", 1);
    const parsedLimit = parsePositiveIntParam(
        limit,
        "limit",
        DEFAULT_RESERVATIONS_LIMIT,
        MAX_RESERVATIONS_LIMIT
    );

    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const baseRequest = pool.request().input("ProfileId", sql.UniqueIdentifier, profileId);
    const conditions = ["ProfileId = @ProfileId"];

    if (status && status !== "all") {
        if (!ALLOWED_RESERVATION_STATUSES.includes(status)) {
            throw createHttpError(400, "Trạng thái lọc không hợp lệ.", "status");
        }
        baseRequest.input("Status", sql.VarChar(30), status);
        conditions.push("Status = @Status");
    }

    const trimmedDate = typeof date === "string" ? date.trim() : "";
    if (trimmedDate) {
        if (!isValidCalendarDate(trimmedDate)) {
            throw createHttpError(400, "Ngày lọc không hợp lệ (YYYY-MM-DD).", "date");
        }
        baseRequest.input("ReservationDate", sql.Date, trimmedDate);
        conditions.push("ReservationDate = @ReservationDate");
    }

    const trimmedSearch = typeof search === "string" ? search.trim() : "";
    if (trimmedSearch) {
        baseRequest.input("Search", sql.NVarChar(150), `%${trimmedSearch}%`);
        conditions.push("(CustomerName LIKE @Search OR CustomerPhone LIKE @Search)");
    }

    const whereClause = conditions.join(" AND ");
    const offset = (parsedPage - 1) * parsedLimit;

    const countRequest = pool.request().input("ProfileId", sql.UniqueIdentifier, profileId);
    if (status && status !== "all") countRequest.input("Status", sql.VarChar(30), status);
    if (trimmedDate) countRequest.input("ReservationDate", sql.Date, trimmedDate);
    if (trimmedSearch) countRequest.input("Search", sql.NVarChar(150), `%${trimmedSearch}%`);

    const [totalRes, countsRes, listRes] = await Promise.all([
        countRequest.query(`
            SELECT COUNT(*) AS Total
            FROM dbo.TableReservations
            WHERE ${whereClause}
        `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT Status, COUNT(*) AS Cnt
                FROM dbo.TableReservations
                WHERE ProfileId = @ProfileId
                GROUP BY Status
            `),
        baseRequest
            .input("Offset", sql.Int, offset)
            .input("Limit", sql.Int, parsedLimit)
            .query(`
                SELECT
                    Id, ProfileId, CustomerName, CustomerPhone, CustomerEmail,
                    ReservationDate, StartTime, EndTime, DurationMinutes, PartySize,
                    AreaPreference, CustomerNote, Status, OwnerNote,
                    CreatedAt, UpdatedAt, ConfirmedAt, CancelledAt
                FROM dbo.TableReservations
                WHERE ${whereClause}
                ORDER BY ReservationDate DESC, StartTime DESC, CreatedAt DESC, Id ASC
                OFFSET @Offset ROWS FETCH NEXT @Limit ROWS ONLY
            `)
    ]);

    const total = Number(totalRes.recordset[0]?.Total ?? 0);
    const totalPages = total === 0 ? 0 : Math.ceil(total / parsedLimit);

    const counts = {
        pending: 0,
        confirmed: 0,
        rejected: 0,
        cancelled: 0,
        completed: 0,
        noShow: 0
    };
    for (const row of countsRes.recordset || []) {
        if (row.Status === "no_show") counts.noShow = Number(row.Cnt || 0);
        else if (Object.prototype.hasOwnProperty.call(counts, row.Status)) {
            counts[row.Status] = Number(row.Cnt || 0);
        }
    }

    const ids = listRes.recordset.map((r) => r.Id);
    const tableMap = await fetchAssignedTablesMap(pool, profileId, ids);

    return {
        reservations: listRes.recordset.map((row) =>
            formatReservation(row, tableMap.get(String(row.Id).toLowerCase()) || [])
        ),
        pagination: {
            page: parsedPage,
            limit: parsedLimit,
            total,
            totalPages
        },
        counts
    };
};

const getOwnerReservationSchedule = async (accountId, userRole, query = {}, requestedProfileId = null) => {
    const range = resolveScheduleDateRange(query);
    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const [tablesRes, reservationsRes, availRes] = await Promise.all([
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT Id, TableCode, TableName, AreaName, Capacity, AllowCombine, Status, SortOrder
                FROM dbo.RestaurantTables
                WHERE ProfileId = @ProfileId
                ORDER BY SortOrder ASC, TableCode ASC
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("StartDate", sql.Date, range.startDate)
            .input("EndDate", sql.Date, range.endDate)
            .query(`
                SELECT
                    Id, CustomerName, PartySize, ReservationDate,
                    StartTime, EndTime, DurationMinutes, Status, AreaPreference
                FROM dbo.TableReservations
                WHERE ProfileId = @ProfileId
                  AND ReservationDate >= @StartDate
                  AND ReservationDate <= @EndDate
                  AND Status IN ('pending', 'confirmed')
                ORDER BY ReservationDate ASC, StartTime ASC, CreatedAt ASC, Id ASC
            `),
        pool
            .request()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT DayOfWeek, StartTime, EndTime, IsDayOff
                FROM dbo.Availabilities
                WHERE ProfileId = @ProfileId
                ORDER BY DayOfWeek ASC
            `)
    ]);

    const confirmedIds = reservationsRes.recordset
        .filter((r) => r.Status === "confirmed")
        .map((r) => r.Id);
    const tableMap = await fetchAssignedTablesMap(pool, profileId, confirmedIds);

    return {
        range,
        tables: tablesRes.recordset.map((t) => ({
            id: String(t.Id).toLowerCase(),
            tableCode: t.TableCode,
            tableName: t.TableName ?? null,
            areaName: t.AreaName ?? null,
            capacity: Number(t.Capacity),
            allowCombine: Boolean(t.AllowCombine),
            status: t.Status,
            sortOrder: Number(t.SortOrder ?? 0)
        })),
        reservations: reservationsRes.recordset.map((r) => {
            const idLower = String(r.Id).toLowerCase();
            const isConfirmed = r.Status === "confirmed";
            return {
                reservationId: idLower,
                customerName: r.CustomerName,
                partySize: Number(r.PartySize),
                reservationDate: formatDateOnly(r.ReservationDate),
                startTime: formatTimeOnly(r.StartTime),
                endTime: formatTimeOnly(r.EndTime),
                durationMinutes: Number(r.DurationMinutes),
                status: r.Status,
                isHoldingTable: isConfirmed,
                areaPreference: r.AreaPreference ?? null,
                assignedTables: isConfirmed
                    ? (tableMap.get(idLower) || []).map((t) => ({
                          id: String(t.TableId || t.Id || t.id).toLowerCase(),
                          tableCode: t.TableCode || t.tableCode,
                          tableName: t.TableName ?? t.tableName ?? null,
                          areaName: t.AreaName ?? t.areaName ?? null,
                          capacity: Number(t.Capacity ?? t.capacity)
                      }))
                    : []
            };
        }),
        availabilities: availRes.recordset.map((a) => ({
            dayOfWeek: Number(a.DayOfWeek),
            startTime: formatTimeOnly(a.StartTime),
            endTime: formatTimeOnly(a.EndTime),
            isDayOff: Boolean(a.IsDayOff)
        }))
    };
};

const getOwnerReservationById = async (accountId, userRole, reservationId, requestedProfileId = null) => {
    if (!UUID_REGEX.test(String(reservationId || ""))) {
        throw createHttpError(400, "ID đặt bàn không hợp lệ.");
    }

    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, reservationId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT
                Id, ProfileId, CustomerName, CustomerPhone, CustomerEmail,
                ReservationDate, StartTime, EndTime, DurationMinutes, PartySize,
                AreaPreference, CustomerNote, Status, OwnerNote,
                CreatedAt, UpdatedAt, ConfirmedAt, CancelledAt
            FROM dbo.TableReservations
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (res.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy yêu cầu đặt bàn.");
    }

    const row = res.recordset[0];
    const tableMap = await fetchAssignedTablesMap(pool, profileId, [row.Id]);
    return formatReservation(row, tableMap.get(String(row.Id).toLowerCase()) || []);
};

const confirmOwnerReservation = async (
    accountId,
    userRole,
    reservationId,
    payload = {},
    requestedProfileId = null
) => {
    if (!UUID_REGEX.test(String(reservationId || ""))) {
        throw createHttpError(400, "ID đặt bàn không hợp lệ.");
    }

    const ownerNote =
        typeof payload.ownerNote === "string" && payload.ownerNote.trim()
            ? payload.ownerNote.trim().slice(0, 1000)
            : null;

    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
            txBegun = true;
        }

        // Fixed lock order: Profiles -> RestaurantSettings -> RestaurantTables -> TableReservations
        await getRequest()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT Id
                FROM dbo.Profiles ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @ProfileId
            `);

        const settings = await loadEffectiveSettings(transaction || pool, profileId, Boolean(transaction));

        const targetRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, reservationId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT
                    Id, ProfileId, ReservationDate, StartTime, EndTime,
                    DurationMinutes, PartySize, AreaPreference, Status
                FROM dbo.TableReservations ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE Id = @Id AND ProfileId = @ProfileId
            `);

        if (targetRes.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy yêu cầu đặt bàn.");
        }

        const row = targetRes.recordset[0];
        if (row.Status !== "pending") {
            throw createHttpError(
                409,
                `Chỉ có thể xác nhận yêu cầu đang ở trạng thái chờ duyệt (hiện tại: '${row.Status}').`,
                null,
                "RESERVATION_STATUS_CONFLICT"
            );
        }

        const dateStr = formatDateOnly(row.ReservationDate);
        const startStr = formatTimeOnly(row.StartTime);
        const endStr = formatTimeOnly(row.EndTime);
        const nowInVn = getNowInHoChiMinh();
        await validateOpeningHoursAndWindow(
            transaction || pool,
            profileId,
            dateStr,
            startStr,
            Number(row.DurationMinutes),
            nowInVn
        );

        const alloc = await findAndAllocateTablesInTx(
            transaction || pool,
            profileId,
            dateStr,
            toMinutes(startStr),
            toMinutes(endStr),
            Number(row.PartySize),
            settings,
            row.AreaPreference,
            Boolean(transaction)
        );

        if (!alloc.allocated) {
            throw createHttpError(
                409,
                "Không còn bàn phù hợp để xác nhận yêu cầu đặt bàn này.",
                null,
                "NO_AVAILABLE_TABLE"
            );
        }

        const updRes = await getRequest()
            .input("Id", sql.UniqueIdentifier, reservationId)
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .input("OwnerNote", sql.NVarChar(1000), ownerNote)
            .query(`
                UPDATE dbo.TableReservations
                SET
                    Status = 'confirmed',
                    OwnerNote = COALESCE(@OwnerNote, OwnerNote),
                    ConfirmedAt = SYSUTCDATETIME(),
                    UpdatedAt = SYSUTCDATETIME()
                OUTPUT
                    INSERTED.Id, INSERTED.ProfileId, INSERTED.CustomerName, INSERTED.CustomerPhone,
                    INSERTED.CustomerEmail, INSERTED.ReservationDate, INSERTED.StartTime,
                    INSERTED.EndTime, INSERTED.DurationMinutes, INSERTED.PartySize,
                    INSERTED.AreaPreference, INSERTED.CustomerNote, INSERTED.Status,
                    INSERTED.OwnerNote, INSERTED.CreatedAt, INSERTED.UpdatedAt,
                    INSERTED.ConfirmedAt, INSERTED.CancelledAt
                WHERE Id = @Id AND ProfileId = @ProfileId AND Status = 'pending'
            `);

        if (updRes.recordset.length === 0) {
            throw createHttpError(
                409,
                "Trạng thái đặt bàn đã thay đổi bởi một thao tác khác.",
                null,
                "RESERVATION_STATUS_CONFLICT"
            );
        }

        for (const table of alloc.tables) {
            await getRequest()
                .input("ReservationId", sql.UniqueIdentifier, reservationId)
                .input("TableId", sql.UniqueIdentifier, table.id)
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .query(`
                    INSERT INTO dbo.TableReservationTables (ReservationId, TableId, ProfileId)
                    VALUES (@ReservationId, @TableId, @ProfileId)
                `);
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatReservation(updRes.recordset[0], alloc.tables);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback error
            }
        }
        throw error;
    }
};

const transitionSimpleReservationStatus = async (
    accountId,
    userRole,
    reservationId,
    { expectedStatus, nextStatus, ownerNote = null, timeRule = null },
    requestedProfileId = null
) => {
    if (!UUID_REGEX.test(String(reservationId || ""))) {
        throw createHttpError(400, "ID đặt bàn không hợp lệ.");
    }

    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const existingRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, reservationId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT Id, Status, ReservationDate, StartTime, EndTime
            FROM dbo.TableReservations
            WHERE Id = @Id AND ProfileId = @ProfileId
        `);

    if (existingRes.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy yêu cầu đặt bàn.");
    }

    const current = existingRes.recordset[0];
    if (current.Status !== expectedStatus) {
        throw createHttpError(
            409,
            `Không thể chuyển trạng thái từ '${current.Status}' sang '${nextStatus}'.`,
            null,
            "RESERVATION_STATUS_CONFLICT"
        );
    }

    if (timeRule) {
        const nowInVn = getNowInHoChiMinh();
        const dateStr = formatDateOnly(current.ReservationDate);
        const startMins = toMinutes(formatTimeOnly(current.StartTime));
        const endMins = toMinutes(formatTimeOnly(current.EndTime));

        if (timeRule === "after_end") {
            const ended =
                nowInVn.dateStr > dateStr ||
                (nowInVn.dateStr === dateStr && nowInVn.minutesOfDay >= endMins);
            if (!ended) {
                throw createHttpError(
                    400,
                    "Không thể hoàn thành lượt đặt bàn trước thời điểm kết thúc dự kiến."
                );
            }
        } else if (timeRule === "after_start") {
            const started =
                nowInVn.dateStr > dateStr ||
                (nowInVn.dateStr === dateStr && nowInVn.minutesOfDay >= startMins);
            if (!started) {
                throw createHttpError(
                    400,
                    "Không thể đánh dấu không đến (no-show) trước giờ hẹn."
                );
            }
        }
    }

    const normalizedNote =
        typeof ownerNote === "string" && ownerNote.trim() ? ownerNote.trim().slice(0, 1000) : null;

    const updRes = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, reservationId)
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .input("NextStatus", sql.VarChar(30), nextStatus)
        .input("ExpectedStatus", sql.VarChar(30), expectedStatus)
        .input("OwnerNote", sql.NVarChar(1000), normalizedNote)
        .query(`
            UPDATE dbo.TableReservations
            SET
                Status = @NextStatus,
                OwnerNote = COALESCE(@OwnerNote, OwnerNote),
                CancelledAt = ${nextStatus === "cancelled" ? "SYSUTCDATETIME()" : "CancelledAt"},
                UpdatedAt = SYSUTCDATETIME()
            OUTPUT
                INSERTED.Id, INSERTED.ProfileId, INSERTED.CustomerName, INSERTED.CustomerPhone,
                INSERTED.CustomerEmail, INSERTED.ReservationDate, INSERTED.StartTime,
                INSERTED.EndTime, INSERTED.DurationMinutes, INSERTED.PartySize,
                INSERTED.AreaPreference, INSERTED.CustomerNote, INSERTED.Status,
                INSERTED.OwnerNote, INSERTED.CreatedAt, INSERTED.UpdatedAt,
                INSERTED.ConfirmedAt, INSERTED.CancelledAt
            WHERE Id = @Id AND ProfileId = @ProfileId AND Status = @ExpectedStatus
        `);

    if (updRes.recordset.length === 0) {
        throw createHttpError(
            409,
            "Trạng thái đặt bàn đã thay đổi bởi một thao tác khác.",
            null,
            "RESERVATION_STATUS_CONFLICT"
        );
    }

    const tableMap = await fetchAssignedTablesMap(pool, profileId, [reservationId]);
    return formatReservation(updRes.recordset[0], tableMap.get(String(reservationId).toLowerCase()) || []);
};

const rejectOwnerReservation = (accountId, userRole, reservationId, payload = {}, requestedProfileId = null) =>
    transitionSimpleReservationStatus(accountId, userRole, reservationId, {
        expectedStatus: "pending",
        nextStatus: "rejected",
        ownerNote: payload.ownerNote
    }, requestedProfileId);

const cancelOwnerReservation = (accountId, userRole, reservationId, payload = {}, requestedProfileId = null) =>
    transitionSimpleReservationStatus(accountId, userRole, reservationId, {
        expectedStatus: "confirmed",
        nextStatus: "cancelled",
        ownerNote: payload.ownerNote
    }, requestedProfileId);

const completeOwnerReservation = (accountId, userRole, reservationId, payload = {}, requestedProfileId = null) =>
    transitionSimpleReservationStatus(accountId, userRole, reservationId, {
        expectedStatus: "confirmed",
        nextStatus: "completed",
        ownerNote: payload.ownerNote,
        timeRule: "after_end"
    }, requestedProfileId);

const noShowOwnerReservation = (accountId, userRole, reservationId, payload = {}, requestedProfileId = null) =>
    transitionSimpleReservationStatus(accountId, userRole, reservationId, {
        expectedStatus: "confirmed",
        nextStatus: "no_show",
        ownerNote: payload.ownerNote,
        timeRule: "after_start"
    }, requestedProfileId);

module.exports = {
    getPublicReservationOptionsBySlug,
    createPublicReservationBySlug,
    listOwnerReservations,
    getOwnerReservationSchedule,
    getOwnerReservationById,
    confirmOwnerReservation,
    rejectOwnerReservation,
    cancelOwnerReservation,
    completeOwnerReservation,
    noShowOwnerReservation
};
