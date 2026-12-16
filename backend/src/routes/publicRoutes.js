const express = require("express");
const publicController = require("../controllers/publicController");

const router = express.Router();

router.get("/:slug", publicController.getPublicBio);
router.get("/:slug/slots", publicController.getPublicSlots);
router.post("/:slug/bookings", publicController.createPublicBooking);

module.exports = router;
