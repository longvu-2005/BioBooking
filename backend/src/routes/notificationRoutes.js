const express = require("express");
const notificationController = require("../controllers/notificationController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);
router.get("/", notificationController.listNotifications);

module.exports = router;
