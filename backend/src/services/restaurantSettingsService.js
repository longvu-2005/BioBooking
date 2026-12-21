const { sql, getPool } = require("../config/database");
const {
    DEFAULT_RESTAURANT_SETTINGS,
    getOwnerRestaurantContext,
    validateSettingsPayload
} = require("../utils/restaurantValidator");

const formatSettings = (profileId, row) => {
    if (!row) {
        return {
            profileId: String(profileId).toLowerCase(),
            ...DEFAULT_RESTAURANT_SETTINGS,
            isDefault: true,
            createdAt: null,
            updatedAt: null
        };
    }

    return {
        profileId: String(row.ProfileId).toLowerCase(),
        approvalMode: row.ApprovalMode,
        defaultDiningMinutes: Number(row.DefaultDiningMinutes),
        allowTableCombine: Boolean(row.AllowTableCombine),
        maxPartySize: Number(row.MaxPartySize),
        isDefault: false,
        createdAt: row.CreatedAt,
        updatedAt: row.UpdatedAt
    };
};

const getSettings = async (accountId, userRole, requestedProfileId = null) => {
    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const res = await pool
        .request()
        .input("ProfileId", sql.UniqueIdentifier, profileId)
        .query(`
            SELECT
                ProfileId, ApprovalMode, DefaultDiningMinutes,
                AllowTableCombine, MaxPartySize, CreatedAt, UpdatedAt
            FROM dbo.RestaurantSettings
            WHERE ProfileId = @ProfileId
        `);

    return formatSettings(profileId, res.recordset[0] || null);
};

const upsertSettings = async (accountId, userRole, payload, requestedProfileId = null) => {
    const data = validateSettingsPayload(payload);
    const pool = await getPool();
    const { profileId } = await getOwnerRestaurantContext(pool, accountId, userRole, requestedProfileId);

    const useTransaction = typeof pool.transaction === "function";
    const transaction = useTransaction ? pool.transaction() : null;
    let txBegun = false;
    const getRequest = () => (transaction ? transaction.request() : pool.request());

    try {
        if (transaction) {
            await transaction.begin();
            txBegun = true;
        }

        const existingRes = await getRequest()
            .input("ProfileId", sql.UniqueIdentifier, profileId)
            .query(`
                SELECT ProfileId
                FROM dbo.RestaurantSettings ${transaction ? "WITH (UPDLOCK, HOLDLOCK)" : ""}
                WHERE ProfileId = @ProfileId
            `);

        let resultRow;
        if (existingRes.recordset.length > 0) {
            const updRes = await getRequest()
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .input("ApprovalMode", sql.VarChar(30), data.approvalMode)
                .input("DefaultDiningMinutes", sql.Int, data.defaultDiningMinutes)
                .input("AllowTableCombine", sql.Bit, data.allowTableCombine ? 1 : 0)
                .input("MaxPartySize", sql.Int, data.maxPartySize)
                .query(`
                    UPDATE dbo.RestaurantSettings
                    SET
                        ApprovalMode = @ApprovalMode,
                        DefaultDiningMinutes = @DefaultDiningMinutes,
                        AllowTableCombine = @AllowTableCombine,
                        MaxPartySize = @MaxPartySize,
                        UpdatedAt = SYSUTCDATETIME()
                    OUTPUT
                        INSERTED.ProfileId, INSERTED.ApprovalMode, INSERTED.DefaultDiningMinutes,
                        INSERTED.AllowTableCombine, INSERTED.MaxPartySize,
                        INSERTED.CreatedAt, INSERTED.UpdatedAt
                    WHERE ProfileId = @ProfileId
                `);
            resultRow = updRes.recordset[0];
        } else {
            const insRes = await getRequest()
                .input("ProfileId", sql.UniqueIdentifier, profileId)
                .input("ApprovalMode", sql.VarChar(30), data.approvalMode)
                .input("DefaultDiningMinutes", sql.Int, data.defaultDiningMinutes)
                .input("AllowTableCombine", sql.Bit, data.allowTableCombine ? 1 : 0)
                .input("MaxPartySize", sql.Int, data.maxPartySize)
                .query(`
                    INSERT INTO dbo.RestaurantSettings (
                        ProfileId, ApprovalMode, DefaultDiningMinutes,
                        AllowTableCombine, MaxPartySize
                    )
                    OUTPUT
                        INSERTED.ProfileId, INSERTED.ApprovalMode, INSERTED.DefaultDiningMinutes,
                        INSERTED.AllowTableCombine, INSERTED.MaxPartySize,
                        INSERTED.CreatedAt, INSERTED.UpdatedAt
                    VALUES (
                        @ProfileId, @ApprovalMode, @DefaultDiningMinutes,
                        @AllowTableCombine, @MaxPartySize
                    )
                `);
            resultRow = insRes.recordset[0];
        }

        if (transaction && txBegun) {
            await transaction.commit();
            txBegun = false;
        }

        return formatSettings(profileId, resultRow);
    } catch (error) {
        if (transaction && txBegun) {
            try {
                await transaction.rollback();
            } catch {
                // Ignore rollback errors
            }
        }
        throw error;
    }
};

module.exports = {
    getSettings,
    upsertSettings
};
