const express = require("express");
const notificationController = require("../controllers/notificationController");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(attachOwnerProfileContext);
router.get("/", notificationController.listNotifications);

module.exports = router;
