const express = require("express");
const websiteController = require("../controllers/websiteController");
const websiteAssetController = require("../controllers/websiteAssetController");
const websiteAiRoutes = require("./websiteAiRoutes");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");
const { singleAssetUploadMiddleware } = require("../middlewares/assetUploadMiddleware");

const router = express.Router();

// Read-only System Template endpoints
router.get("/templates", websiteController.listTemplates);
router.get("/templates/:templateId", websiteController.getTemplateById);
router.get("/templates/:templateId/preview", websiteController.getTemplatePreview);

// Owner Asset file delivery (supports Bearer JWT or short-lived signed token)
router.get(
    "/assets/:assetId/file",
    websiteAssetController.authenticateOwnerAssetRequest,
    websiteAssetController.getOwnerAssetFile
);

router.use(authenticate);
router.use(attachOwnerProfileContext);

router.use("/ai", websiteAiRoutes);

router.get("/sites/me", websiteController.getMySite);
router.post("/sites", websiteController.createMySite);
router.get("/pages", websiteController.listMyPages);
router.post("/pages", websiteController.createPage);
router.post("/pages/from-template", websiteController.createPageFromTemplate);
router.get("/pages/:pageId", websiteController.getPageById);
router.put("/pages/:pageId/draft", websiteController.savePageDraft);
router.post("/pages/:pageId/publish", websiteController.publishPage);
router.post("/pages/:pageId/unpublish", websiteController.unpublishPage);
router.get("/pages/:pageId/versions", websiteController.listPageVersions);
router.get("/pages/:pageId/versions/:versionId", websiteController.getPageVersionById);
router.post("/pages/:pageId/versions/:versionId/restore", websiteController.restorePageVersion);
router.get("/pages/:pageId/preview", websiteController.getPagePreview);

router.post("/assets", singleAssetUploadMiddleware, websiteAssetController.uploadAsset);
router.get("/assets", websiteAssetController.listAssets);
router.get("/assets/:assetId", websiteAssetController.getAssetById);
router.delete("/assets/:assetId", websiteAssetController.deleteAsset);

module.exports = router;
