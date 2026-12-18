const express = require("express");
const websiteController = require("../controllers/websiteController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/sites/me", websiteController.getMySite);
router.post("/sites", websiteController.createMySite);
router.get("/pages", websiteController.listMyPages);
router.post("/pages", websiteController.createPage);
router.get("/pages/:pageId", websiteController.getPageById);
router.put("/pages/:pageId/draft", websiteController.savePageDraft);
router.get("/pages/:pageId/preview", websiteController.getPagePreview);

module.exports = router;
