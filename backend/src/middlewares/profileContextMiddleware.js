const { getPool } = require("../config/database");
const { resolveOwnerProfileContext } = require("../utils/profileContextResolver");

/**
 * Express middleware factory that resolves the active Owner Profile from the
 * optional `X-Profile-Id` request header and attaches `req.profileId`,
 * `req.profile`, and `req.profileContext`.
 *
 * Must run after `authenticate`. Never attach to `/auth/*` or `/public/*`.
 */
const createOwnerProfileContextMiddleware = (options = {}) => {
    const { poolProvider = getPool, allowMissing = false } = options || {};

    return async (req, res, next) => {
        try {
            if (!req.user || !req.user.id) {
                return res.status(401).json({
                    success: false,
                    message: "Authentication required."
                });
            }

            const rawHeader = req.headers ? req.headers["x-profile-id"] : undefined;
            if (Array.isArray(rawHeader)) {
                return res.status(400).json({
                    success: false,
                    code: "INVALID_PROFILE_ID",
                    field: "profileId",
                    message: "Header X-Profile-Id không hợp lệ."
                });
            }

            const pool = await poolProvider();
            const context = await resolveOwnerProfileContext(
                pool,
                req.user.id,
                req.user.role,
                rawHeader ?? null,
                { allowMissing }
            );

            req.profileId = context ? context.profileId : null;
            req.profile = context ? context.profile : null;
            req.profileContext = context;
            req.requestedProfileId =
                typeof rawHeader === "string" && rawHeader.trim().length > 0 && context
                    ? context.profileId
                    : null;

            return next();
        } catch (error) {
            return next(error);
        }
    };
};

const attachOwnerProfileContext = createOwnerProfileContextMiddleware();

module.exports = {
    createOwnerProfileContextMiddleware,
    attachOwnerProfileContext
};
