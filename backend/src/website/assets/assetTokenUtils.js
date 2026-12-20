const jwt = require("jsonwebtoken");

function getAssetTokenSecret() {
    if (process.env.JWT_SECRET) {
        return process.env.JWT_SECRET;
    }
    if (String(process.env.NODE_ENV || "").toLowerCase() === "production") {
        throw new Error("JWT_SECRET is required for asset access tokens in production.");
    }
    return "dev-asset-preview-secret";
}

function signAssetAccessToken({ assetId, siteId, expiresIn = "15m" }) {
    return jwt.sign(
        {
            purpose: "website_asset_preview",
            assetId: String(assetId).toLowerCase(),
            siteId: String(siteId).toLowerCase()
        },
        getAssetTokenSecret(),
        { expiresIn }
    );
}

function verifyAssetAccessToken(token, expectedAssetId) {
    if (!token || typeof token !== "string") {
        return null;
    }
    try {
        const decoded = jwt.verify(token, getAssetTokenSecret());
        if (!decoded || decoded.purpose !== "website_asset_preview") {
            return null;
        }
        if (
            expectedAssetId &&
            String(decoded.assetId || "").toLowerCase() !== String(expectedAssetId).toLowerCase()
        ) {
            return null;
        }
        return decoded;
    } catch {
        return null;
    }
}

module.exports = {
    signAssetAccessToken,
    verifyAssetAccessToken
};
