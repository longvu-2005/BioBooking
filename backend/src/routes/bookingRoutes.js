const express = require("express");
const bookingController = require("../controllers/bookingController");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(attachOwnerProfileContext);

router.get("/", bookingController.listBookings);
router.patch("/:id/status", bookingController.updateBookingStatus);

module.exports = router;
