const express = require("express");
const galleryController = require("../controllers/galleryController");
const { authenticate } = require("../middlewares/authMiddleware");
const { attachOwnerProfileContext } = require("../middlewares/profileContextMiddleware");

const router = express.Router();

router.use(authenticate);
router.use(attachOwnerProfileContext);

router.get("/", galleryController.listGalleryItems);
router.post("/", galleryController.createGalleryItem);
router.patch("/reorder", galleryController.reorderGalleryItems);
router.put("/:id", galleryController.updateGalleryItem);
router.delete("/:id", galleryController.deleteGalleryItem);

module.exports = router;
