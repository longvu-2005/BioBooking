import assert from "node:assert/strict";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

const STORE_A = "aaaa1111-1111-4111-8111-111111111111";
const STORE_B = "bbbb2222-2222-4222-8222-222222222222";

const run = async () => {
    const vite = await createServer({
        root: process.cwd() + "/frontend",
        server: { middlewareMode: true },
        appType: "custom",
        logLevel: "silent"
    });

    try {
        const businessModules = await vite.ssrLoadModule("/src/config/businessModules.js");
        const apiMod = await vite.ssrLoadModule("/src/services/api.js");
        const galleryService = await vite.ssrLoadModule("/src/services/galleryService.js");
        const { default: ProfilePreview } = await vite.ssrLoadModule(
            "/src/features/onboarding/components/ProfilePreview.jsx"
        );
        await vite.ssrLoadModule("/src/features/profile/ProfileManagementPage.jsx");
        await vite.ssrLoadModule("/src/features/profile/GalleryManagementPage.jsx");

        // 1. personal_brand & sidebar nav
        assert.equal(businessModules.normalizeBusinessType("personal_brand"), "personal_brand");
        const navItems = businessModules.getModuleNavDefinitions({
            businessType: "personal_brand",
            enabledModules: ["service_booking"]
        });
        assert.ok(navItems.some((item) => item.to === "/dashboard/gallery"), "Gallery nav item must be present");
        assert.ok(navItems.some((item) => item.to === "/dashboard/profile"), "Profile nav item must be present");

        // 2. resolveMediaUrl & Multi-Store X-Profile-Id header switching
        assert.equal(
            galleryService.resolveMediaUrl("/api/public/assets/11111111-1111-4111-8111-111111111111"),
            "http://localhost:5000/api/public/assets/11111111-1111-4111-8111-111111111111"
        );
        assert.equal(
            galleryService.resolveMediaUrl("https://cdn.example.com/photo.jpg"),
            "https://cdn.example.com/photo.jpg"
        );

        apiMod.setActiveProfileContext(STORE_A);
        const cfgGalleryA = apiMod.applyAuthAndProfileHeaders({ url: "/gallery", headers: {} });
        assert.equal(cfgGalleryA.headers["X-Profile-Id"], STORE_A);

        const cfgAssetA = apiMod.applyAuthAndProfileHeaders({ url: "/website/assets", headers: {} });
        assert.equal(cfgAssetA.headers["X-Profile-Id"], STORE_A);

        const cfgProfileA = apiMod.applyAuthAndProfileHeaders({ url: `/profiles/${STORE_A}`, headers: {} });
        assert.equal(cfgProfileA.headers["X-Profile-Id"], undefined);

        apiMod.setActiveProfileContext(STORE_B);
        const cfgGalleryB = apiMod.applyAuthAndProfileHeaders({ url: "/gallery", headers: {} });
        assert.equal(cfgGalleryB.headers["X-Profile-Id"], STORE_B);

        // 3. ProfilePreview SSR with full Core Bio + Cover + Socials + Gallery
        const fullHtml = renderToStaticMarkup(
            React.createElement(ProfilePreview, {
                shopName: "Minh Nguyen Coach",
                slug: "coach-minh",
                bio: "Personal brand & wellness coach",
                avatarUrl: "/api/public/assets/11111111-1111-4111-8111-111111111111",
                coverImageUrl: "/api/public/assets/22222222-2222-4222-8222-222222222222",
                themeColor: "purple",
                address: "District 1, HCMC",
                phone: "0901234567",
                publicEmail: "minh@coach.vn",
                zaloUrl: "https://zalo.me/coachminh",
                facebookUrl: "https://facebook.com/coachminh",
                instagramUrl: "https://instagram.com/coachminh",
                tiktokUrl: "https://tiktok.com/@coachminh",
                websiteUrl: "https://coachminh.vn",
                businessTypeLabel: "Thương hiệu cá nhân",
                galleryItems: [
                    {
                        id: "g1",
                        imageUrl: "/api/public/assets/33333333-3333-4333-8333-333333333333",
                        caption: "Workshop",
                        isActive: true
                    },
                    {
                        id: "g2",
                        imageUrl: "https://cdn.example.com/hidden.jpg",
                        caption: "Hidden",
                        isActive: false
                    }
                ],
                showPublicLink: true
            })
        );

        assert.ok(fullHtml.includes("Minh Nguyen Coach"));
        assert.ok(fullHtml.includes("Thương hiệu cá nhân"));
        assert.ok(fullHtml.includes("http://localhost:5000/api/public/assets/11111111-1111-4111-8111-111111111111"));
        assert.ok(fullHtml.includes("http://localhost:5000/api/public/assets/22222222-2222-4222-8222-222222222222"));
        assert.ok(fullHtml.includes("minh@coach.vn"));
        assert.ok(fullHtml.includes("Instagram"));
        assert.ok(fullHtml.includes("TikTok"));
        assert.ok(fullHtml.includes("Website"));
        assert.ok(fullHtml.includes("http://localhost:5000/api/public/assets/33333333-3333-4333-8333-333333333333"));
        assert.ok(!fullHtml.includes("hidden.jpg"), "Inactive gallery item must not appear in preview");
        assert.ok(fullHtml.includes('/public/coach-minh'));

        // 4. ProfilePreview backward compatibility (Onboarding minimal props)
        const legacyHtml = renderToStaticMarkup(
            React.createElement(ProfilePreview, {
                shopName: "Spa Hoa",
                slug: "spa-hoa",
                bio: "Relax",
                avatarUrl: "",
                themeColor: "pink"
            })
        );
        assert.ok(legacyHtml.includes("Spa Hoa"));
        assert.ok(legacyHtml.includes("longbio.vn/spa-hoa"));

        console.log("PHASE 22 GROUP 3 OWNER BIO FRONTEND TESTS: ALL PASSED");
    } finally {
        await vite.close();
    }
};

run().catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
});
