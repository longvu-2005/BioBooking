const express = require("express");
const profileController = require("../controllers/profileController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/business-types", profileController.getBusinessTypes);
router.get("/me", profileController.getMyProfile);
router.put("/me", profileController.updateMyProfile);
router.patch("/me/modules", profileController.updateMyBusinessModules);
router.get("/check-slug/:slug", profileController.checkSlug);

router.get("/", profileController.listProfiles);
router.post("/", profileController.createProfile);
router.get("/:profileId", profileController.getProfileById);
router.put("/:profileId", profileController.updateProfileById);
router.patch("/:profileId/modules", profileController.updateProfileModulesById);

module.exports = router;
