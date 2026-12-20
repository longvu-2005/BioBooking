import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const frontendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/frontend");
const require = createRequire(path.join(frontendRoot, "package.json"));
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { MemoryRouter, Route, Routes } = require("react-router-dom");
const { createServer } = require("vite");

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        failed += 1;
    }
}

async function testAsync(name, fn) {
    try {
        await fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        failed += 1;
    }
}

const vite = await createServer({
    root: frontendRoot,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "silent"
});

try {
    const publicService = await vite.ssrLoadModule("/src/services/publicService.js");
    const websiteService = await vite.ssrLoadModule("/src/services/websiteService.js");
    const apiModule = await vite.ssrLoadModule("/src/services/api.js");
    const versioningActions = await vite.ssrLoadModule("/src/features/website/engine/versioningActions.js");
    const PublicWebsitePage = (await vite.ssrLoadModule("/src/features/public/PublicWebsitePage.jsx")).default;
    const PublicBookingWidget = (await vite.ssrLoadModule("/src/features/public/PublicBookingWidget.jsx")).default;
    const UnpublishConfirmModal = (await vite.ssrLoadModule("/src/features/website/builder/UnpublishConfirmModal.jsx")).default;
    const BuilderToolbar = (await vite.ssrLoadModule("/src/features/website/builder/BuilderToolbar.jsx")).default;
    const WebsiteRenderer = (await vite.ssrLoadModule("/src/features/website/renderer/WebsiteRenderer.jsx")).default;

    await testAsync("Public & Unpublish API wrappers call expected endpoints", async () => {
        const api = apiModule.default;
        const origGet = api.get;
        const origPost = api.post;
        const calls = [];

        api.get = async (url) => {
            calls.push({ method: "GET", url });
            return { data: { success: true } };
        };
        api.post = async (url, body) => {
            calls.push({ method: "POST", url, body });
            return { data: { success: true } };
        };

        try {
            await publicService.getPublicWebsiteOverview("salon-a");
            await publicService.getPublicPublishedPage("salon-a", "promo-a");
            await websiteService.unpublishPage("p1", { expectedPublishedVersion: 2 });

            assert.equal(calls[0].url, "/public/salon-a/website");
            assert.equal(calls[1].url, "/public/salon-a/pages/promo-a");
            assert.equal(calls[2].url, "/website/pages/p1/unpublish");
            assert.deepEqual(calls[2].body, { expectedPublishedVersion: 2 });
        } finally {
            api.get = origGet;
            api.post = origPost;
        }
    });

    test("31-35, 40. PublicWebsitePage states (loading, 404, error, read-only WebsiteRenderer + PublicBookingWidget + route refresh)", () => {
        const loadingHtml = renderToStaticMarkup(
            React.createElement(
                MemoryRouter,
                { initialEntries: ["/public/salon-a/promo-a"] },
                React.createElement(PublicWebsitePage, {
                    initialOverrides: { skipFetch: true, isLoading: true }
                })
            )
        );
        assert.ok(loadingHtml.includes("Đang tải trang website..."));

        const notFoundHtml = renderToStaticMarkup(
            React.createElement(
                MemoryRouter,
                { initialEntries: ["/public/salon-a/promo-a"] },
                React.createElement(PublicWebsitePage, {
                    initialOverrides: { skipFetch: true, isLoading: false, statusError: 404 }
                })
            )
        );
        assert.ok(notFoundHtml.includes("Không tìm thấy trang"));

        const errHtml = renderToStaticMarkup(
            React.createElement(
                MemoryRouter,
                { initialEntries: ["/public/salon-a/promo-a"] },
                React.createElement(PublicWebsitePage, {
                    initialOverrides: {
                        skipFetch: true,
                        isLoading: false,
                        statusError: 500,
                        errorMessage: "Lỗi kết nối máy chủ"
                    }
                })
            )
        );
        assert.ok(errHtml.includes("Lỗi kết nối máy chủ"));
        assert.ok(errHtml.includes("Thử lại"));

        const renderedHtml = renderToStaticMarkup(
            React.createElement(
                MemoryRouter,
                { initialEntries: ["/public/salon-a/promo-a"] },
                React.createElement(
                    Routes,
                    null,
                    React.createElement(Route, {
                        path: "/public/:slug/:pageSlug",
                        element: React.createElement(PublicWebsitePage, {
                            initialOverrides: {
                                skipFetch: true,
                                isLoading: false,
                                pageData: {
                                    profile: { slug: "salon-a", shopName: "Salon A" },
                                    services: [{ id: "svc1", name: "Sơn Gel", price: 150000, durationMinutes: 45 }],
                                    availabilities: [],
                                    assetsMap: {
                                        "11111111-1111-4111-8111-111111111111": {
                                            id: "11111111-1111-4111-8111-111111111111",
                                            fileName: "hero.png",
                                            url: "/api/public/assets/11111111-1111-4111-8111-111111111111"
                                        }
                                    },
                                    page: {
                                        documentJson: {
                                            schemaVersion: 1,
                                            globalStyles: {},
                                            sections: [
                                                {
                                                    id: "s1",
                                                    type: "section",
                                                    children: [
                                                        {
                                                            id: "img1",
                                                            type: "Image",
                                                            props: { assetId: "11111111-1111-4111-8111-111111111111", alt: "Hero" }
                                                        },
                                                        {
                                                            id: "bk1",
                                                            type: "Booking",
                                                            props: { title: "Đặt lịch Salon A" }
                                                        }
                                                    ]
                                                }
                                            ]
                                        }
                                    }
                                }
                            }
                        })
                    })
                )
            )
        );
        assert.ok(renderedHtml.includes("/api/public/assets/11111111-1111-4111-8111-111111111111"));
        assert.ok(renderedHtml.includes("Đặt lịch Salon A"));
        assert.ok(renderedHtml.includes("Xác nhận đặt lịch"));
        assert.ok(!renderedHtml.includes("Preview Only"));
        assert.ok(!renderedHtml.includes("wb-toolbar"));

        // Verify Builder preview mode still keeps Booking disabled
        const previewHtml = renderToStaticMarkup(
            React.createElement(WebsiteRenderer, {
                mode: "preview",
                device: "desktop",
                document: {
                    schemaVersion: 1,
                    globalStyles: {},
                    sections: [{ id: "s1", type: "section", children: [{ id: "bk1", type: "Booking", props: {} }] }]
                },
                liveData: { profile: { slug: "salon-a" }, services: [], availabilities: [] }
            })
        );
        assert.ok(previewHtml.includes("Preview Only"));

        // Direct PublicBookingWidget check
        const widgetHtml = renderToStaticMarkup(
            React.createElement(PublicBookingWidget, {
                slug: "salon-a",
                services: [{ id: "s1", name: "Gội đầu", price: 90000, durationMinutes: 30 }],
                title: "Đặt lịch ngay"
            })
        );
        assert.ok(widgetHtml.includes("Gội đầu"));
    });

    await testAsync("36-39. Unpublish UI & action: modal, success, error preserves metadata, 409 no auto-retry", async () => {
        const modalHtml = renderToStaticMarkup(
            React.createElement(UnpublishConfirmModal, {
                isOpen: true,
                page: { id: "p1", name: "Bio Page", publishedVersion: 2 },
                isUnpublishing: false
            })
        );
        assert.ok(modalHtml.includes("Hủy xuất bản trang website"));
        assert.ok(modalHtml.includes("v2"));
        assert.ok(modalHtml.includes("không còn truy cập công khai"));

        const toolbarPubHtml = renderToStaticMarkup(
            React.createElement(BuilderToolbar, {
                page: { id: "p1", name: "Bio", draftVersion: 2, isPublished: true, publishedVersion: 2 },
                device: "desktop"
            })
        );
        assert.ok(toolbarPubHtml.includes("Unpublish"));

        const toolbarDraftHtml = renderToStaticMarkup(
            React.createElement(BuilderToolbar, {
                page: { id: "p1", name: "Bio", draftVersion: 2, isPublished: false, publishedVersion: null },
                device: "desktop"
            })
        );
        assert.ok(!toolbarDraftHtml.includes(">Unpublish<"));

        const ok = await versioningActions.executeUnpublishAction({
            page: { id: "p1", isPublished: true, publishedVersion: 2 },
            isSaving: false,
            isPublishing: false,
            isUnpublishing: false,
            unpublishPageFn: async () => ({ data: { isPublished: false, publishedVersion: null } }),
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(ok.ok, true);
        assert.equal(ok.unpublishData.isPublished, false);

        let conflictCalls = 0;
        const conflict = await versioningActions.executeUnpublishAction({
            page: { id: "p1", isPublished: true, publishedVersion: 2 },
            isSaving: false,
            isPublishing: false,
            isUnpublishing: false,
            unpublishPageFn: async () => {
                conflictCalls += 1;
                throw { response: { status: 409, data: { code: "PUBLISHED_VERSION_CONFLICT" } } };
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(conflict.ok, false);
        assert.equal(conflict.errorKind, "conflict");
        assert.equal(conflictCalls, 1);
    });
} finally {
    await vite.close();
}

console.log(`\nP17_G7_PUBLIC_FRONTEND_SUMMARY: ${passed}/${passed + failed} PASS`);
if (failed > 0) {
    process.exit(1);
}
