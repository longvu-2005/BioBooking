const express = require("express");
const availabilityController = require("../controllers/availabilityController");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(attachOwnerProfileContext);

router.get("/", availabilityController.getAvailabilities);
router.put("/", availabilityController.updateAvailabilities);

module.exports = router;
