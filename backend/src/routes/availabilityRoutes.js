const express = require("express");
const availabilityController = require("../controllers/availabilityController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/", availabilityController.getAvailabilities);
router.put("/", availabilityController.updateAvailabilities);

module.exports = router;
