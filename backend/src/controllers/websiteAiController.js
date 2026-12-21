const websiteAiService = require("../services/websiteAiService");

const generateWebsite = async (req, res, next) => {
    try {
        const result = await websiteAiService.generateWebsiteProposal(
            req.user.id,
            req.user.role,
            req.body || {},
            {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

const chatEditWebsite = async (req, res, next) => {
    try {
        const result = await websiteAiService.chatEditWebsiteProposal(
            req.user.id,
            req.user.role,
            req.body || {},
            {},
            req.requestedProfileId ?? null
        );
        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (error) {
        return next(error);
    }
};

module.exports = {
    generateWebsite,
    chatEditWebsite
};
