const express = require("express");
const restaurantController = require("../controllers/restaurantController");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(attachOwnerProfileContext);

router.get("/settings", restaurantController.getSettings);
router.put("/settings", restaurantController.updateSettings);

router.get("/tables", restaurantController.listTables);
router.post("/tables", restaurantController.createTable);
router.patch("/tables/reorder", restaurantController.reorderTables);
router.get("/tables/:id", restaurantController.getTableById);
router.put("/tables/:id", restaurantController.updateTable);
router.delete("/tables/:id", restaurantController.deleteTable);
router.patch("/tables/:id/status", restaurantController.updateTableStatus);

module.exports = router;
