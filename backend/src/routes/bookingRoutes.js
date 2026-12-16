const express = require("express");
const bookingController = require("../controllers/bookingController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/", bookingController.listBookings);
router.patch("/:id/status", bookingController.updateBookingStatus);

module.exports = router;
