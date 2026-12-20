const express = require("express");
const websiteAiController = require("../controllers/websiteAiController");
const { createAiRateLimitMiddleware } = require("../middlewares/aiRateLimitMiddleware");

const router = express.Router();
const aiRateLimiter = createAiRateLimitMiddleware();

router.post("/generate", aiRateLimiter, websiteAiController.generateWebsite);
router.post("/chat", aiRateLimiter, websiteAiController.chatEditWebsite);

module.exports = router;
