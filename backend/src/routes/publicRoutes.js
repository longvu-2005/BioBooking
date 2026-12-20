const express = require("express");
const publicController = require("../controllers/publicController");
const websiteAssetController = require("../controllers/websiteAssetController");

const router = express.Router();

const reservationRateHits = new Map();
const RATE_WINDOW_MS = 60 * 1000;
const MAX_RESERVATIONS_PER_WINDOW = 30;

const publicReservationRateLimit = (req, res, next) => {
    if (process.env.DISABLE_PUBLIC_RATE_LIMIT === "true") {
        return next();
    }
    const key = `${req.ip || "unknown"}:${String(req.params.slug || "").toLowerCase()}`;
    const now = Date.now();
    const record = reservationRateHits.get(key);
    if (!record || now - record.windowStart > RATE_WINDOW_MS) {
        reservationRateHits.set(key, { windowStart: now, count: 1 });
        return next();
    }
    if (record.count >= MAX_RESERVATIONS_PER_WINDOW) {
        return res.status(429).json({
            success: false,
            code: "RATE_LIMITED",
            message: "Bạn gửi yêu cầu đặt bàn quá nhanh. Vui lòng thử lại sau 1 phút."
        });
    }
    record.count += 1;
    return next();
};

router.get("/assets/:assetId", websiteAssetController.getPublicAssetFile);
router.get("/:slug/website", publicController.getPublicWebsiteOverview);
router.get("/:slug/pages/:pageSlug", publicController.getPublicPublishedPage);
router.get("/:slug/menu", publicController.getPublicMenu);
router.get("/:slug/reservation-options", publicController.getPublicReservationOptions);
router.post("/:slug/reservations", publicReservationRateLimit, publicController.createPublicReservation);
router.get("/:slug", publicController.getPublicBio);
router.get("/:slug/slots", publicController.getPublicSlots);
router.post("/:slug/bookings", publicController.createPublicBooking);

module.exports = router;
