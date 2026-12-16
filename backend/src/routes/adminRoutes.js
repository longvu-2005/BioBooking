const express = require("express");
const adminController = require("../controllers/adminController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/overview", adminController.getOverview);
router.get("/owners", adminController.listOwners);
router.patch("/owners/:id/toggle-active", adminController.toggleOwnerActive);
router.get("/shops", adminController.listShops);

module.exports = router;
