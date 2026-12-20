const express = require("express");
const publicController = require("../controllers/publicController");
const websiteAssetController = require("../controllers/websiteAssetController");

const router = express.Router();

router.get("/assets/:assetId", websiteAssetController.getPublicAssetFile);
router.get("/:slug/website", publicController.getPublicWebsiteOverview);
router.get("/:slug/pages/:pageSlug", publicController.getPublicPublishedPage);
router.get("/:slug", publicController.getPublicBio);
router.get("/:slug/slots", publicController.getPublicSlots);
router.post("/:slug/bookings", publicController.createPublicBooking);

module.exports = router;
