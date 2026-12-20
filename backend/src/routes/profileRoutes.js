const express = require("express");
const profileController = require("../controllers/profileController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/business-types", profileController.getBusinessTypes);
router.post("/", profileController.createProfile);
router.get("/me", profileController.getMyProfile);
router.put("/me", profileController.updateMyProfile);
router.patch("/me/modules", profileController.updateMyBusinessModules);
router.get("/check-slug/:slug", profileController.checkSlug);

module.exports = router;
