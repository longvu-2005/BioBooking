const express = require("express");
const dashboardController = require("../controllers/dashboardController");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(attachOwnerProfileContext);

router.get("/overview", dashboardController.getOverview);

module.exports = router;
