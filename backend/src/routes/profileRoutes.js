const express = require("express");
const profileController = require("../controllers/profileController");
const { authenticate } = require("../middlewares/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.post("/", profileController.createProfile);
router.get("/me", profileController.getMyProfile);
router.put("/me", profileController.updateMyProfile);
router.get("/check-slug/:slug", profileController.checkSlug);

module.exports = router;
