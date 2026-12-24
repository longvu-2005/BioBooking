import assert from "node:assert/strict";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { MemoryRouter } from "react-router-dom";

const run = async () => {
    const vite = await createServer({
        root: process.cwd() + "/frontend",
        server: { middlewareMode: true },
        appType: "custom",
        logLevel: "silent"
    });

    try {
        const { default: PublicBioPage } = await vite.ssrLoadModule(
            "/src/features/public/PublicBioPage.jsx"
        );

        const renderBio = (initialOverrides) =>
            renderToStaticMarkup(
                React.createElement(
                    MemoryRouter,
                    null,
                    React.createElement(PublicBioPage, { initialOverrides })
                )
            );

        // 1. spa_salon with Cover, Avatar, Gallery (active + inactive), Services, Hours
        const spaHtml = renderBio({
            slug: "spa-hoa",
            skipFetch: true,
            bioData: {
                businessType: "spa_salon",
                enabledModules: ["service_booking"],
                profile: {
                    slug: "spa-hoa",
                    shopName: "Spa Hoa Sen",
                    bio: "Chăm sóc da chuyên sâu",
                    avatarUrl: "/api/public/assets/11111111-1111-4111-8111-111111111111",
                    coverImageUrl: "/api/public/assets/22222222-2222-4222-8222-222222222222",
                    address: "123 Le Loi, Q1",
                    phone: "0901234567",
                    publicEmail: "hi@spahoa.vn",
                    zaloUrl: "https://zalo.me/spahoa",
                    facebookUrl: "https://facebook.com/spahoa",
                    themeColor: "pink"
                },
                services: [
                    { id: "s1", name: "Facial 60p", price: 350000, durationMinutes: 60 }
                ],
                availabilities: [
                    { dayOfWeek: 1, startTime: "09:00", endTime: "20:00", isDayOff: false },
                    { dayOfWeek: 0, startTime: "09:00", endTime: "20:00", isDayOff: true }
                ],
                gallery: [
                    { id: "g2", imageUrl: "https://cdn.example.com/b.jpg", caption: "Second", displayOrder: 1, isActive: true },
                    { id: "g1", imageUrl: "/api/public/assets/33333333-3333-4333-8333-333333333333", caption: "First", displayOrder: 0, isActive: true },
                    { id: "g3", imageUrl: "https://cdn.example.com/hidden.jpg", caption: "HiddenItem", displayOrder: 2, isActive: false }
                ]
            }
        });

        assert.ok(spaHtml.includes("Spa Hoa Sen"));
        assert.ok(spaHtml.includes("http://localhost:5000/api/public/assets/22222222-2222-4222-8222-222222222222"));
        assert.ok(spaHtml.includes("mailto:hi@spahoa.vn"));
        assert.ok(spaHtml.includes("Facial 60p"));
        assert.ok(spaHtml.includes("Đặt lịch ngay"));
        assert.ok(spaHtml.includes("Thư viện hình ảnh"));
        assert.ok(spaHtml.includes("First"));
        assert.ok(!spaHtml.includes("HiddenItem"), "Inactive gallery item must be excluded");
        assert.ok(spaHtml.indexOf("First") < spaHtml.indexOf("Second"), "Gallery must be sorted by displayOrder");
        assert.ok(!spaHtml.includes("Chỉnh sửa ảnh"), "No owner edit controls on public bio");

        // 2. restaurant with menu & table_reservation, NO Spa booking UI
        const restHtml = renderBio({
            slug: "bep-viet",
            skipFetch: true,
            bioData: {
                businessType: "restaurant",
                enabledModules: ["menu_catalog", "table_reservation"],
                profile: {
                    slug: "bep-viet",
                    shopName: "Bếp Việt",
                    themeColor: "orange"
                },
                menu: {
                    categories: [{ id: "c1", name: "Món chính" }],
                    items: [{ id: "m1", categoryId: "c1", name: "Phở Bò", price: 65000, availabilityStatus: "available" }]
                },
                reservationOptions: { settings: { maxPartySize: 10 }, areas: ["Sảnh chính"] }
            }
        });
        assert.ok(restHtml.includes("Bếp Việt"));
        assert.ok(restHtml.includes("Phở Bò"));
        assert.ok(restHtml.includes("Đặt bàn ngay"));
        assert.ok(!restHtml.includes("Dịch vụ &amp; Đặt lịch"));

        // 3. cafe with menu_catalog ONLY (table_reservation disabled)
        const cafeHtml = renderBio({
            slug: "ca-phe-m",
            skipFetch: true,
            bioData: {
                businessType: "cafe",
                enabledModules: ["menu_catalog"],
                profile: { slug: "ca-phe-m", shopName: "Cà Phê M", themeColor: "green" },
                menu: {
                    categories: [{ id: "c1", name: "Đồ uống" }],
                    items: [{ id: "m1", categoryId: "c1", name: "Bạc Xỉu", price: 39000, availabilityStatus: "available" }]
                }
            }
        });
        assert.ok(cafeHtml.includes("Bạc Xỉu"));
        assert.ok(cafeHtml.includes("Xem thực đơn"));
        assert.ok(!cafeHtml.includes("Đặt bàn ngay"));
        assert.ok(!cafeHtml.includes("Đặt bàn trực tuyến"));

        // 4. personal_brand without cover, without gallery, with invalid & valid social links
        const pbHtml = renderBio({
            slug: "coach-minh",
            skipFetch: true,
            bioData: {
                businessType: "personal_brand",
                enabledModules: [],
                profile: {
                    slug: "coach-minh",
                    shopName: "Minh Coach",
                    coverImageUrl: null,
                    avatarUrl: null,
                    instagramUrl: "https://instagram.com/coachminh",
                    tiktokUrl: "https://tiktok.com/@coachminh",
                    websiteUrl: "javascript:alert(1)",
                    themeColor: "purple"
                },
                gallery: []
            }
        });
        assert.ok(pbHtml.includes("Minh Coach"));
        assert.ok(pbHtml.includes("Thương hiệu cá nhân"));
        assert.ok(pbHtml.includes("Instagram"));
        assert.ok(pbHtml.includes("TikTok"));
        assert.ok(!pbHtml.includes("javascript:alert(1)"), "Unsafe URL must not render");
        assert.ok(!pbHtml.includes("pub-banner__cover"), "No cover image element when coverImageUrl is null");
        assert.ok(!pbHtml.includes("Thư viện hình ảnh"), "No gallery section when gallery is empty");
        assert.ok(!pbHtml.includes("Đặt lịch ngay"));

        // 5. Published Website Builder flow (no regression, no duplicate legacy sections)
        const builderHtml = renderBio({
            slug: "builder-shop",
            skipFetch: true,
            bioData: {
                businessType: "spa_salon",
                enabledModules: ["service_booking"],
                profile: { slug: "builder-shop", shopName: "Builder Shop", themeColor: "blue" }
            },
            publishedBioPage: {
                page: {
                    documentJson: {
                        schemaVersion: 1,
                        sections: [
                            {
                                id: "sec_1",
                                type: "section",
                                children: [
                                    {
                                        id: "cmp_1",
                                        type: "Heading",
                                        props: { text: "Custom Builder Heading", level: "h1" }
                                    }
                                ]
                            }
                        ]
                    }
                },
                assetsMap: {}
            }
        });
        assert.ok(builderHtml.includes("Custom Builder Heading"));
        assert.ok(!builderHtml.includes("pub-hero-card"), "Published Website Builder must not render duplicate legacy hero");

        console.log("PHASE 22 GROUP 4 PUBLIC BIO PRESENTATION TESTS: ALL PASSED");
    } finally {
        await vite.close();
    }
};

run().catch((err) => {
    console.error("TEST FAILED:", err);
    process.exit(1);
});
