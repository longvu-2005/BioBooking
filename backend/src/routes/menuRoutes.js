const express = require("express");
const menuController = require("../controllers/menuController");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(attachOwnerProfileContext);

router.get("/categories", menuController.listCategories);
router.post("/categories", menuController.createCategory);
router.patch("/categories/reorder", menuController.reorderCategories);
router.put("/categories/:id", menuController.updateCategory);
router.delete("/categories/:id", menuController.deleteCategory);
router.patch("/categories/:id/status", menuController.updateCategoryStatus);

router.get("/items", menuController.listMenuItems);
router.post("/items", menuController.createMenuItem);
router.patch("/items/reorder", menuController.reorderMenuItems);
router.get("/items/:id", menuController.getMenuItemById);
router.put("/items/:id", menuController.updateMenuItem);
router.delete("/items/:id", menuController.deleteMenuItem);
router.patch("/items/:id/availability", menuController.updateMenuItemAvailability);

module.exports = router;
