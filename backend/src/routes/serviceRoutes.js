const express = require("express");
const serviceController = require("../controllers/serviceController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/", serviceController.listServices);
router.get("/:id", serviceController.getServiceById);
router.post("/", serviceController.createService);
router.put("/:id", serviceController.updateService);
router.patch("/:id/toggle", serviceController.toggleService);
router.delete("/:id", serviceController.deleteService);

module.exports = router;
