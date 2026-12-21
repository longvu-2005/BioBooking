const { sql, getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");

const createHttpError = (statusCode, message, field = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    if (field) error.field = field;
    return error;
};

const getOwnerProfileId = async (pool, accountId, userRole, requestedProfileId = null) => {
    const context = await resolveOwnerProfileContext(
        pool,
        accountId,
        userRole,
        requestedProfileId
    );
    return context.profileId;
};

const formatTimeStr = (value) => {
    if (!value) return "09:00";
    if (value instanceof Date) return value.toISOString().slice(11, 16);
    return String(value).slice(0, 5);
};

const getMyAvailabilities = async (accountId, userRole, requestedProfileId = null) => {
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);

    const result = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT Id, ProfileId, DayOfWeek, StartTime, EndTime, SlotInterval, IsDayOff
            FROM dbo.Availabilities
            WHERE ProfileId = @ProfileId
            ORDER BY DayOfWeek ASC
        `);

    const byDay = new Map();
    for (const row of result.recordset) {
        byDay.set(Number(row.DayOfWeek), {
            id: row.Id,
            dayOfWeek: Number(row.DayOfWeek),
            startTime: formatTimeStr(row.StartTime),
            endTime: formatTimeStr(row.EndTime),
            slotInterval: Number(row.SlotInterval),
            isDayOff: Boolean(row.IsDayOff),
            isConfigured: true
        });
    }

    const days = [];
    for (let d = 0; d <= 6; d += 1) {
        days.push(
            byDay.get(d) || {
                id: null,
                dayOfWeek: d,
                startTime: "09:00",
                endTime: "18:00",
                slotInterval: 60,
                isDayOff: d === 0,
                isConfigured: false
            }
        );
    }

    return days;
};

const upsertMyAvailabilities = async (accountId, userRole, days, requestedProfileId = null) => {
    const pool = await getPool();
    const profileId = await getOwnerProfileId(pool, accountId, userRole, requestedProfileId);

    const transaction = typeof pool.transaction === "function" ? pool.transaction() : new sql.Transaction(pool);
    const getTxRequest = () =>
        typeof transaction.request === "function" ? transaction.request() : new sql.Request(transaction);
    let started = false;

    try {
        await transaction.begin();
        started = true;

        for (const item of days) {
            const startSql = `${item.startTime}:00`;
            const endSql = `${item.endTime}:00`;

            const existing = await getTxRequest()
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .input("DayOfWeek", sql.TinyInt, item.dayOfWeek)
                .query("SELECT Id FROM dbo.Availabilities WHERE ProfileId = @ProfileId AND DayOfWeek = @DayOfWeek");

            if (existing.recordset.length > 0) {
                await getTxRequest()
                    .input("ProfileId", sql.UniqueIdentifier, profileId)
                    .input("DayOfWeek", sql.TinyInt, item.dayOfWeek)
                    .input("StartTime", sql.VarChar(8), startSql)
                    .input("EndTime", sql.VarChar(8), endSql)
                    .input("SlotInterval", sql.Int, item.slotInterval)
                    .input("IsDayOff", sql.Bit, item.isDayOff ? 1 : 0)
                    .query(`
                        UPDATE dbo.Availabilities
                        SET
                            StartTime = CAST(@StartTime AS TIME),
                            EndTime = CAST(@EndTime AS TIME),
                            SlotInterval = @SlotInterval,
                            IsDayOff = @IsDayOff
                        WHERE ProfileId = @ProfileId AND DayOfWeek = @DayOfWeek
                    `);
            } else {
                await getTxRequest()
                    .input("ProfileId", sql.UniqueIdentifier, profileId)
                    .input("DayOfWeek", sql.TinyInt, item.dayOfWeek)
                    .input("StartTime", sql.VarChar(8), startSql)
                    .input("EndTime", sql.VarChar(8), endSql)
                    .input("SlotInterval", sql.Int, item.slotInterval)
                    .input("IsDayOff", sql.Bit, item.isDayOff ? 1 : 0)
                    .query(`
                        INSERT INTO dbo.Availabilities (ProfileId, DayOfWeek, StartTime, EndTime, SlotInterval, IsDayOff)
                        VALUES (@ProfileId, @DayOfWeek, CAST(@StartTime AS TIME), CAST(@EndTime AS TIME), @SlotInterval, @IsDayOff)
                    `);
            }
        }

        await transaction.commit();
        started = false;

        return getMyAvailabilities(accountId, userRole, requestedProfileId);
    } catch (error) {
        if (started) {
            try {
                await transaction.rollback();
            } catch (rbErr) {
                console.error("Availability rollback failed:", rbErr.message);
            }
        }
        throw error;
    }
};

module.exports = {
    getMyAvailabilities,
    upsertMyAvailabilities
};
