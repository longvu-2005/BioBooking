const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const { OAuth2Client } = require("google-auth-library");
const { sql, getPool } = require("../config/database");
const { signToken } = require("../utils/jwt");
const { sendPasswordResetOtpEmail } = require("../utils/mailer");

const googleClient = new OAuth2Client();

const SALT_ROUNDS = 10;
const OTP_EXPIRES_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

const otpStore = new Map();

const createHttpError = (statusCode, message, field = null, appCode = null) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    error.isOperational = true;
    if (field) {
        error.field = field;
    }
    if (appCode) {
        error.appCode = appCode;
    }
    return error;
};

const extractSessionVersion = (account) => {
    const version = Number(account?.SessionVersion);
    if (!Number.isInteger(version) || version < 1) {
        throw new Error("Invalid account session version.");
    }
    return version;
};

const {
    formatProfileResponse,
    fetchProfileModuleRows,
    getMultiBusinessSchemaCapabilities,
    syncProfileModules
} = require("./profileService");

const formatAccountResponse = (account) => ({
    id: account.Id,
    email: account.Email,
    fullName: account.FullName,
    role: account.Role,
    isActive: Boolean(account.IsActive),
    createdAt: account.CreatedAt
});

const computeNeedsProfileSetup = (role, profile) => role === "owner" && !profile;

const findProfileByAccountId = async (pool, accountId) => {
    const schema = await getMultiBusinessSchemaCapabilities(pool);
    const profileResult = await pool
        .request()
        .input("AccountId", sql.UniqueIdentifier, accountId)
        .query(`
            SELECT
                Id,
                AccountId,
                Slug,
                ShopName,
                Bio,
                AvatarUrl,
                Address,
                Phone,
                ZaloUrl,
                FacebookUrl,
                ThemeColor,
                IsPro,
                ${schema.hasBusinessType ? "BusinessType," : ""}
                ${schema.hasOnboardingTracking ? "OnboardingStatus, OnboardingStep," : ""}
                CreatedAt
            FROM dbo.Profiles
            WHERE AccountId = @AccountId
        `);

    if (profileResult.recordset.length === 0) {
        return null;
    }

    const row = profileResult.recordset[0];
    const moduleRows = await fetchProfileModuleRows(pool, row.Id, schema);
    return formatProfileResponse(row, moduleRows);
};

const hashOtp = (normalizedEmail, otp) => {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
        throw new Error("JWT_SECRET is not configured in environment variables.");
    }
    return crypto
        .createHmac("sha256", secret)
        .update(`${normalizedEmail}:${otp}`)
        .digest("hex");
};

const verifyStoredOtp = (normalizedEmail, otp) => {
    const record = otpStore.get(normalizedEmail);

    if (!record) {
        throw createHttpError(400, "Mã OTP không tồn tại hoặc đã được sử dụng.", "otp");
    }

    if (Date.now() > record.expiresAt) {
        otpStore.delete(normalizedEmail);
        throw createHttpError(400, "Mã OTP đã hết hạn. Vui lòng yêu cầu mã mới.", "otp");
    }

    if (record.attempts >= OTP_MAX_ATTEMPTS) {
        otpStore.delete(normalizedEmail);
        throw createHttpError(429, "Bạn đã nhập sai OTP quá nhiều lần. Vui lòng yêu cầu mã mới.", "otp");
    }

    const incomingHash = Buffer.from(hashOtp(normalizedEmail, otp), "hex");
    const storedHash = Buffer.from(record.otpHash, "hex");

    if (incomingHash.length !== storedHash.length || !crypto.timingSafeEqual(incomingHash, storedHash)) {
        record.attempts += 1;
        const remaining = OTP_MAX_ATTEMPTS - record.attempts;
        if (remaining <= 0) {
            otpStore.delete(normalizedEmail);
            throw createHttpError(429, "Bạn đã nhập sai OTP quá nhiều lần. Vui lòng yêu cầu mã mới.", "otp");
        }
        throw createHttpError(400, `Mã OTP không chính xác. Còn ${remaining} lần thử.`, "otp");
    }

    return record;
};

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
                    INSERTED.SessionVersion,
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
        const schema = await getMultiBusinessSchemaCapabilities(transaction);
        const syncedRows = schema.hasProfileModules
            ? await syncProfileModules(transaction, createdProfile.Id, ["service_booking"])
            : null;

        await transaction.commit();
        transactionStarted = false;

        const token = signToken({
            id: createdAccount.Id,
            email: createdAccount.Email,
            role: createdAccount.Role,
            sessionVersion: extractSessionVersion(createdAccount)
        });

        return {
            user: formatAccountResponse(createdAccount),
            profile: formatProfileResponse(createdProfile, syncedRows),
            needsProfileSetup: false,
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
                SessionVersion,
                CreatedAt
            FROM dbo.Accounts
            WHERE Email = @Email
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(401, "Invalid email or password.");
    }

    const account = result.recordset[0];

    if (!account.IsActive) {
        throw createHttpError(403, "Account is disabled.", null, "ACCOUNT_DISABLED");
    }

    if (!account.PasswordHash) {
        throw createHttpError(401, "Invalid email or password.");
    }

    const isPasswordValid = await bcrypt.compare(password, account.PasswordHash);
    if (!isPasswordValid) {
        throw createHttpError(401, "Invalid email or password.");
    }

    const profile = await findProfileByAccountId(pool, account.Id);

    const token = signToken({
        id: account.Id,
        email: account.Email,
        role: account.Role,
        sessionVersion: extractSessionVersion(account)
    });

    return {
        user: formatAccountResponse(account),
        profile,
        needsProfileSetup: computeNeedsProfileSetup(account.Role, profile),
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
        throw createHttpError(403, "Account is disabled.", null, "ACCOUNT_DISABLED");
    }

    const profile = await findProfileByAccountId(pool, account.Id);

    return {
        user: formatAccountResponse(account),
        profile,
        needsProfileSetup: computeNeedsProfileSetup(account.Role, profile)
    };
};

const forgotPasswordOtp = async ({ email }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const existingRecord = otpStore.get(normalizedEmail);

    if (existingRecord && Date.now() - existingRecord.createdAt < OTP_RESEND_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - existingRecord.createdAt)) / 1000);
        throw createHttpError(429, `Vui lòng đợi ${waitSeconds} giây trước khi gửi lại mã OTP.`, "email");
    }

    const pool = await getPool();
    const result = await pool
        .request()
        .input("Email", sql.NVarChar(255), normalizedEmail)
        .query(`
            SELECT Id, Email, FullName, IsActive
            FROM dbo.Accounts
            WHERE LOWER(Email) = @Email
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Email chưa được đăng ký trong hệ thống.", "email");
    }

    const account = result.recordset[0];
    if (!account.IsActive) {
        throw createHttpError(403, "Tài khoản của bạn đã bị vô hiệu hóa.", "email", "ACCOUNT_DISABLED");
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const now = Date.now();

    otpStore.set(normalizedEmail, {
        accountId: account.Id,
        otpHash: hashOtp(normalizedEmail, otp),
        createdAt: now,
        expiresAt: now + OTP_EXPIRES_MS,
        attempts: 0
    });

    try {
        await sendPasswordResetOtpEmail({
            toEmail: account.Email,
            fullName: account.FullName,
            otp,
            expiresInMinutes: 10
        });
    } catch (error) {
        otpStore.delete(normalizedEmail);
        throw error;
    }

    return {
        email: account.Email,
        expiresInMinutes: 10
    };
};

const verifyResetOtp = async ({ email, otp }) => {
    const normalizedEmail = email.trim().toLowerCase();
    verifyStoredOtp(normalizedEmail, otp.trim());
    return { valid: true };
};

const resetPasswordWithOtp = async ({ email, otp, newPassword }) => {
    const normalizedEmail = email.trim().toLowerCase();
    const existingRecord = otpStore.get(normalizedEmail);

    if (existingRecord?.isProcessing) {
        throw createHttpError(409, "Yêu cầu đặt lại mật khẩu đang được xử lý. Vui lòng đợi.", "otp", "OTP_IN_PROGRESS");
    }

    const record = verifyStoredOtp(normalizedEmail, otp.trim());
    record.isProcessing = true;
    let otpConsumed = false;

    try {
        const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
        const pool = await getPool();

        const updateResult = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, record.accountId)
            .input("PasswordHash", sql.NVarChar(255), passwordHash)
            .query(`
                UPDATE dbo.Accounts
                SET
                    PasswordHash = @PasswordHash,
                    SessionVersion = SessionVersion + 1
                WHERE Id = @Id
                  AND IsActive = 1
            `);

        if (updateResult.rowsAffected[0] === 0) {
            const checkResult = await pool
                .request()
                .input("Id", sql.UniqueIdentifier, record.accountId)
                .query("SELECT Id, IsActive FROM dbo.Accounts WHERE Id = @Id");

            if (checkResult.recordset.length > 0 && !checkResult.recordset[0].IsActive) {
                throw createHttpError(403, "Tài khoản của bạn đã bị vô hiệu hóa.", null, "ACCOUNT_DISABLED");
            }

            throw createHttpError(404, "Không tìm thấy tài khoản hợp lệ để cập nhật mật khẩu.");
        }

        otpStore.delete(normalizedEmail);
        otpConsumed = true;

        return { updated: true };
    } finally {
        if (!otpConsumed) {
            record.isProcessing = false;
        }
    }
};

const verifyGoogleCredential = async (credential) => {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) {
        throw createHttpError(503, "GOOGLE_CLIENT_ID is not configured on the server.");
    }

    let payload;
    try {
        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: clientId
        });
        payload = ticket.getPayload();
    } catch {
        throw createHttpError(401, "Token Google không hợp lệ hoặc đã hết hạn.");
    }

    if (!payload || !payload.sub || !payload.email) {
        throw createHttpError(401, "Không thể đọc thông tin tài khoản từ Google token.");
    }

    if (!payload.email_verified) {
        throw createHttpError(401, "Email Google chưa được xác minh.");
    }

    return {
        googleId: payload.sub,
        email: payload.email.trim().toLowerCase(),
        fullName: (payload.name || payload.email.split("@")[0]).trim().slice(0, 150),
        avatarUrl: payload.picture || null
    };
};

const googleLogin = async ({ credential }) => {
    const googleUser = await verifyGoogleCredential(credential);
    const pool = await getPool();

    let account = null;

    const byGoogleId = await pool
        .request()
        .input("GoogleId", sql.NVarChar(255), googleUser.googleId)
        .query(`
            SELECT Id, Email, GoogleId, FullName, Role, IsActive, SessionVersion, CreatedAt
            FROM dbo.Accounts
            WHERE GoogleId = @GoogleId
        `);

    if (byGoogleId.recordset.length > 0) {
        account = byGoogleId.recordset[0];
        if (!account.IsActive) {
            throw createHttpError(403, "Tài khoản của bạn đã bị vô hiệu hóa.", null, "ACCOUNT_DISABLED");
        }
    } else {
        const byEmail = await pool
            .request()
            .input("Email", sql.NVarChar(255), googleUser.email)
            .query(`
                SELECT Id, Email, GoogleId, FullName, Role, IsActive, SessionVersion, CreatedAt
                FROM dbo.Accounts
                WHERE LOWER(Email) = @Email
            `);

        if (byEmail.recordset.length > 0) {
            account = byEmail.recordset[0];
            if (!account.IsActive) {
                throw createHttpError(403, "Tài khoản của bạn đã bị vô hiệu hóa.", null, "ACCOUNT_DISABLED");
            }

            if (account.GoogleId && account.GoogleId !== googleUser.googleId) {
                throw createHttpError(409, "Email này đã được liên kết với một tài khoản Google khác.");
            }

            if (!account.GoogleId) {
                await pool
                    .request()
                    .input("Id", sql.UniqueIdentifier, account.Id)
                    .input("GoogleId", sql.NVarChar(255), googleUser.googleId)
                    .query(`
                        UPDATE dbo.Accounts
                        SET GoogleId = @GoogleId
                        WHERE Id = @Id AND GoogleId IS NULL
                    `);
            }
        } else {
            try {
                const insertResult = await pool
                    .request()
                    .input("Email", sql.NVarChar(255), googleUser.email)
                    .input("GoogleId", sql.NVarChar(255), googleUser.googleId)
                    .input("FullName", sql.NVarChar(150), googleUser.fullName)
                    .query(`
                        INSERT INTO dbo.Accounts (Email, GoogleId, FullName)
                        OUTPUT
                            INSERTED.Id,
                            INSERTED.Email,
                            INSERTED.GoogleId,
                            INSERTED.FullName,
                            INSERTED.Role,
                            INSERTED.IsActive,
                            INSERTED.SessionVersion,
                            INSERTED.CreatedAt
                        VALUES (@Email, @GoogleId, @FullName)
                    `);
                account = insertResult.recordset[0];
            } catch (error) {
                if (error.number === 2627 || error.number === 2601) {
                    throw createHttpError(409, "Tài khoản Google hoặc email đã tồn tại.");
                }
                throw error;
            }
        }
    }

    const profile = await findProfileByAccountId(pool, account.Id);

    const token = signToken({
        id: account.Id,
        email: account.Email,
        role: account.Role,
        sessionVersion: extractSessionVersion(account)
    });

    return {
        user: {
            ...formatAccountResponse(account),
            avatarUrl: googleUser.avatarUrl
        },
        profile,
        needsProfileSetup: computeNeedsProfileSetup(account.Role, profile),
        token
    };
};

const updateAccountProfile = async (accountId, { fullName }) => {
    const pool = await getPool();
    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, accountId)
        .input("FullName", sql.NVarChar(150), fullName.trim())
        .query(`
            UPDATE dbo.Accounts
            SET FullName = @FullName
            OUTPUT
                INSERTED.Id,
                INSERTED.Email,
                INSERTED.FullName,
                INSERTED.Role,
                INSERTED.IsActive,
                INSERTED.CreatedAt
            WHERE Id = @Id AND IsActive = 1
        `);

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy tài khoản.");
    }

    return formatAccountResponse(result.recordset[0]);
};

const changeAccountPassword = async (accountId, expectedSessionVersion, { currentPassword, newPassword }) => {
    if (!Number.isInteger(expectedSessionVersion) || expectedSessionVersion < 1) {
        throw createHttpError(401, "Phiên đăng nhập không hợp lệ.");
    }

    const pool = await getPool();
    const result = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, accountId)
        .query("SELECT Id, PasswordHash, IsActive, SessionVersion FROM dbo.Accounts WHERE Id = @Id");

    if (result.recordset.length === 0) {
        throw createHttpError(404, "Không tìm thấy tài khoản.");
    }

    const account = result.recordset[0];
    if (!account.IsActive) {
        throw createHttpError(403, "Tài khoản của bạn đã bị vô hiệu hóa.", null, "ACCOUNT_DISABLED");
    }

    if (Number(account.SessionVersion) !== expectedSessionVersion) {
        throw createHttpError(409, "Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.", null, "SESSION_CONFLICT");
    }

    if (account.PasswordHash) {
        if (!currentPassword) {
            throw createHttpError(400, "Vui lòng nhập mật khẩu hiện tại.", "currentPassword");
        }
        const isMatch = await bcrypt.compare(currentPassword, account.PasswordHash);
        if (!isMatch) {
            throw createHttpError(400, "Mật khẩu hiện tại không chính xác.", "currentPassword");
        }
    }

    const nextHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
    const updateResult = await pool
        .request()
        .input("Id", sql.UniqueIdentifier, accountId)
        .input("PasswordHash", sql.NVarChar(255), nextHash)
        .input("ExpectedSessionVersion", sql.Int, expectedSessionVersion)
        .query(`
            UPDATE dbo.Accounts
            SET
                PasswordHash = @PasswordHash,
                SessionVersion = SessionVersion + 1
            WHERE Id = @Id
              AND IsActive = 1
              AND SessionVersion = @ExpectedSessionVersion
        `);

    if (updateResult.rowsAffected[0] === 0) {
        const checkResult = await pool
            .request()
            .input("Id", sql.UniqueIdentifier, accountId)
            .query("SELECT Id, IsActive, SessionVersion FROM dbo.Accounts WHERE Id = @Id");

        if (checkResult.recordset.length === 0) {
            throw createHttpError(404, "Không tìm thấy tài khoản.");
        }

        if (!checkResult.recordset[0].IsActive) {
            throw createHttpError(403, "Tài khoản của bạn đã bị vô hiệu hóa.", null, "ACCOUNT_DISABLED");
        }

        throw createHttpError(409, "Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.", null, "SESSION_CONFLICT");
    }

    return { updated: true, requiresRelogin: true };
};

module.exports = {
    register,
    login,
    googleLogin,
    getCurrentUser,
    updateAccountProfile,
    changeAccountPassword,
    forgotPasswordOtp,
    verifyResetOtp,
    resetPasswordWithOtp
};