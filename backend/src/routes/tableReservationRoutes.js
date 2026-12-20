const express = require("express");
const tableReservationController = require("../controllers/tableReservationController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/", tableReservationController.listReservations);
router.get("/schedule", tableReservationController.getSchedule);
router.get("/:id", tableReservationController.getReservationById);
router.patch("/:id/confirm", tableReservationController.confirmReservation);
router.patch("/:id/reject", tableReservationController.rejectReservation);
router.patch("/:id/cancel", tableReservationController.cancelReservation);
router.patch("/:id/complete", tableReservationController.completeReservation);
router.patch("/:id/no-show", tableReservationController.noShowReservation);

module.exports = router;
