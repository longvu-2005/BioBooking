const bcrypt = require("bcryptjs");
const { sql, getPool } = require("../config/database");
const { signToken } = require("../utils/jwt");

const SALT_ROUNDS = 10;

const createHttpError = (statusCode, message, field = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    if (field) {
        error.field = field;
    }
    return error;
};

const formatAccountResponse = (account) => ({
    id: account.Id,
    email: account.Email,
    fullName: account.FullName,
    role: account.Role,
    isActive: Boolean(account.IsActive),
    createdAt: account.CreatedAt
});

const formatProfileResponse = (profile) => ({
    id: profile.Id,
    accountId: profile.AccountId,
    slug: profile.Slug,
    shopName: profile.ShopName,
    themeColor: profile.ThemeColor,
    isPro: Boolean(profile.IsPro),
    createdAt: profile.CreatedAt
});

const register = async ({ shopName, slug, email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedSlug = slug.trim().toLowerCase();
    const trimmedShopName = shopName.trim();
    const accountFullName = trimmedShopName.slice(0, 150);

    const pool = await getPool();

    const existingEmailResult = await pool
        .request()
        .input("Email", sql.NVarChar(255), normalizedEmail)
        .query("SELECT Id FROM dbo.Accounts WHERE LOWER(Email) = @Email");

    if (existingEmailResult.recordset.length > 0) {
        throw createHttpError(409, "Email đã được đăng ký.", "email");
    }

    const existingSlugResult = await pool
        .request()
        .input("Slug", sql.VarChar(100), normalizedSlug)
        .query("SELECT Id FROM dbo.Profiles WHERE LOWER(Slug) = @Slug");

    if (existingSlugResult.recordset.length > 0) {
        throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const transaction = new sql.Transaction(pool);
    let transactionStarted = false;

    try {
        await transaction.begin();
        transactionStarted = true;

        const accountRequest = new sql.Request(transaction);
        const accountInsertResult = await accountRequest
            .input("Email", sql.NVarChar(255), normalizedEmail)
            .input("PasswordHash", sql.NVarChar(255), passwordHash)
            .input("FullName", sql.NVarChar(150), accountFullName)
            .query(`
                INSERT INTO dbo.Accounts (Email, PasswordHash, FullName)
                OUTPUT
                    INSERTED.Id,
                    INSERTED.Email,
                    INSERTED.FullName,
                    INSERTED.Role,
                    INSERTED.IsActive,
                    INSERTED.CreatedAt
                VALUES (@Email, @PasswordHash, @FullName)
            `);

        const createdAccount = accountInsertResult.recordset[0];

        const profileRequest = new sql.Request(transaction);
        const profileInsertResult = await profileRequest
            .input("AccountId", sql.UniqueIdentifier, createdAccount.Id)
            .input("Slug", sql.VarChar(100), normalizedSlug)
            .input("ShopName", sql.NVarChar(200), trimmedShopName)
            .query(`
                INSERT INTO dbo.Profiles (AccountId, Slug, ShopName)
                OUTPUT
                    INSERTED.Id,
                    INSERTED.AccountId,
                    INSERTED.Slug,
                    INSERTED.ShopName,
                    INSERTED.ThemeColor,
                    INSERTED.IsPro,
                    INSERTED.CreatedAt
                VALUES (@AccountId, @Slug, @ShopName)
            `);

        const createdProfile = profileInsertResult.recordset[0];

        await transaction.commit();
        transactionStarted = false;

        const token = signToken({
            id: createdAccount.Id,
            email: createdAccount.Email,
            role: createdAccount.Role
        });

        return {
            user: formatAccountResponse(createdAccount),
            profile: formatProfileResponse(createdProfile),
            token
        };
    } catch (error) {
        if (transactionStarted) {
            try {
                await transaction.rollback();
            } catch (rollbackError) {
                console.error("Transaction rollback failed:", rollbackError.message);
            }
        }

        if (error.number === 2627 || error.number === 2601) {
            const detail = (error.message || "").toLowerCase();
            if (detail.includes("slug")) {
                throw createHttpError(409, "Liên kết tùy chỉnh (slug) đã được sử dụng.", "slug");
            }
            if (detail.includes("email")) {
                throw createHttpError(409, "Email đã được đăng ký.", "email");
            }
        }

        throw error;
    }
};

const login = async ({ email, password }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const pool = await getPool();

    const result = await pool
        .request()
        .input("Email", sql.NVarChar(255), normalizedEmail)
        .query(`
            SELECT
                Id,
                Email,
                PasswordHash,
                FullName,
                Role,
                IsActive,
                CreatedAt
            FROM dbo.Accounts
            WHERE Email = @Email
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(401, "Invalid email or password.");
    }

    const account = result.recordset[0];

    if (!account.IsActive) {
        throw createHttpError(403, "Account is disabled.");
    }

    if (!account.PasswordHash) {
        throw createHttpError(401, "Invalid email or password.");
    }

    const isPasswordValid = await bcrypt.compare(password, account.PasswordHash);
    if (!isPasswordValid) {
        throw createHttpError(401, "Invalid email or password.");
    }

    const token = signToken({
        id: account.Id,
        email: account.Email,
        role: account.Role
    });

    return {
        user: formatAccountResponse(account),
        token
    };
};

const getCurrentUser = async (accountId) => {
    const pool = await getPool();

    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id,
                Email,
                FullName,
                Role,
                IsActive,
                CreatedAt
            FROM dbo.Accounts
            WHERE Id = @Id
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Account not found.");
    }

    const account = result.recordset[0];
    if (!account.IsActive) {
        throw createHttpError(403, "Account is disabled.");
    }

    return formatAccountResponse(account);
};

module.exports = {
    register,
    login,
    getCurrentUser
};
