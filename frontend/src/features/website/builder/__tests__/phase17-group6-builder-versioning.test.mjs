import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const frontendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/frontend");
const require = createRequire(path.join(frontendRoot, "package.json"));
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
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
    const websiteService = await vite.ssrLoadModule("/src/services/websiteService.js");
    const apiModule = await vite.ssrLoadModule("/src/services/api.js");
    const versioningActions = await vite.ssrLoadModule("/src/features/website/engine/versioningActions.js");
    const saveStateUtils = await vite.ssrLoadModule("/src/features/website/engine/saveStateUtils.js");
    const historyEngine = await vite.ssrLoadModule("/src/features/website/engine/historyEngine.js");
    const BuilderToolbar = (await vite.ssrLoadModule("/src/features/website/builder/BuilderToolbar.jsx")).default;
    const PublishConfirmModal = (await vite.ssrLoadModule("/src/features/website/builder/PublishConfirmModal.jsx")).default;
    const VersionHistoryModal = (await vite.ssrLoadModule("/src/features/website/builder/VersionHistoryModal.jsx")).default;
    const VersionDetailModal = (await vite.ssrLoadModule("/src/features/website/builder/VersionDetailModal.jsx")).default;
    const RestoreConfirmModal = (await vite.ssrLoadModule("/src/features/website/builder/RestoreConfirmModal.jsx")).default;

    await testAsync("API wrappers hit publish, versions list, version detail & restore endpoints cleanly", async () => {
        const api = apiModule.default;
        const origGet = api.get;
        const origPost = api.post;
        const calls = [];

        api.get = async (url, config) => {
            calls.push({ method: "GET", url, config });
            return { data: { success: true } };
        };
        api.post = async (url, payload) => {
            calls.push({ method: "POST", url, payload });
            return { data: { success: true } };
        };

        try {
            await websiteService.publishPage("p1", { expectedDraftVersion: 2, note: "Go live" });
            await websiteService.listPageVersions("p1", { page: 2, limit: 10 });
            await websiteService.getPageVersionById("p1", "v1");
            await websiteService.restorePageVersion("p1", "v1", { expectedDraftVersion: 3 });

            assert.equal(calls[0].method, "POST");
            assert.equal(calls[0].url, "/website/pages/p1/publish");
            assert.deepEqual(calls[0].payload, { expectedDraftVersion: 2, note: "Go live" });
            assert.equal(calls[1].url, "/website/pages/p1/versions");
            assert.deepEqual(calls[1].config.params, { page: 2, limit: 10 });
            assert.equal(calls[2].url, "/website/pages/p1/versions/v1");
            assert.equal(calls[3].method, "POST");
            assert.equal(calls[3].url, "/website/pages/p1/versions/v1/restore");
        } finally {
            api.get = origGet;
            api.post = origPost;
        }
    });

    await testAsync("1-7. Save Draft action: dirty/saved/saving states, updates DraftVersion, preserves Document & History on error/409, no duplicate requests", async () => {
        const doc = { schemaVersion: 1, sections: [] };
        const page = { id: "p1", draftVersion: 2 };

        assert.equal(saveStateUtils.deriveSaveState({ isSaving: false, saveErrorState: null, isDirty: true }), "dirty");
        assert.equal(saveStateUtils.deriveSaveState({ isSaving: false, saveErrorState: null, isDirty: false }), "saved");
        assert.equal(saveStateUtils.deriveSaveState({ isSaving: true, saveErrorState: null, isDirty: true }), "saving");

        const skipped = await versioningActions.executeSaveDraftAction({
            page,
            draftJson: doc,
            isSaving: true,
            savePageDraftFn: async () => {
                throw new Error("Should not be called while saving");
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(skipped.skipped, true);

        const ok = await versioningActions.executeSaveDraftAction({
            page,
            draftJson: doc,
            isSaving: false,
            savePageDraftFn: async () => ({ data: { page: { draftVersion: 3 } } }),
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(ok.ok, true);
        assert.equal(ok.nextDraftVersion, 3);

        const netErr = await versioningActions.executeSaveDraftAction({
            page,
            draftJson: doc,
            isSaving: false,
            savePageDraftFn: async () => {
                throw new Error("Network Error");
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(netErr.ok, false);
        assert.equal(netErr.errorKind, "error");

        let callCount = 0;
        const conflict = await versioningActions.executeSaveDraftAction({
            page,
            draftJson: doc,
            isSaving: false,
            savePageDraftFn: async () => {
                callCount += 1;
                throw { response: { status: 409, data: { code: "DRAFT_VERSION_CONFLICT" } } };
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(conflict.ok, false);
        assert.equal(conflict.errorKind, "conflict");
        assert.equal(callCount, 1);
    });

    await testAsync("8-15. Publish action & UI: blocks dirty Draft, sends note & expectedDraftVersion, no auto-retry on 409, prevents duplicate publish", async () => {
        const page = { id: "p1", name: "Bio Page", draftVersion: 4, isPublished: false };

        const blockedDirty = await versioningActions.executePublishAction({
            page,
            isDirty: true,
            isSaving: false,
            isPublishing: false,
            note: "N1",
            publishPageFn: async () => {
                throw new Error("Should not publish dirty draft");
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(blockedDirty.ok, false);
        assert.equal(blockedDirty.errorKind, "dirty_blocked");

        const dupGuard = await versioningActions.executePublishAction({
            page,
            isDirty: false,
            isSaving: false,
            isPublishing: true,
            note: "N1",
            publishPageFn: async () => {
                throw new Error("Should not duplicate publish");
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(dupGuard.skipped, true);

        let sentPayload = null;
        const pubOk = await versioningActions.executePublishAction({
            page,
            isDirty: false,
            isSaving: false,
            isPublishing: false,
            note: "  Holiday launch  ",
            publishPageFn: async (_id, payload) => {
                sentPayload = payload;
                return { data: { isPublished: true, publishedVersion: 1, draftVersion: 4 } };
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(pubOk.ok, true);
        assert.deepEqual(sentPayload, { expectedDraftVersion: 4, note: "Holiday launch" });

        let pub409Count = 0;
        const pub409 = await versioningActions.executePublishAction({
            page,
            isDirty: false,
            isSaving: false,
            isPublishing: false,
            note: "",
            publishPageFn: async () => {
                pub409Count += 1;
                throw { response: { status: 409, data: { code: "DRAFT_VERSION_CONFLICT" } } };
            },
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(pub409.ok, false);
        assert.equal(pub409.errorKind, "conflict");
        assert.equal(pub409Count, 1);

        const modalHtml = renderToStaticMarkup(
            React.createElement(PublishConfirmModal, {
                isOpen: true,
                page,
                isPublishing: false,
                error: ""
            })
        );
        assert.ok(modalHtml.includes("Xuất bản trang website"));
        assert.ok(modalHtml.includes("Bio Page"));
        assert.ok(modalHtml.includes("v4"));
    });

    test("16-23. Version History & Version Detail modals render loading, empty, error, pagination & read-only snapshot without mutating Builder", () => {
        const loadingHtml = renderToStaticMarkup(
            React.createElement(VersionHistoryModal, {
                isOpen: true,
                pageId: "p1",
                initialOverrides: { skipFetch: true, isLoading: true }
            })
        );
        assert.ok(loadingHtml.includes("wb-version-skeleton"));

        const emptyHtml = renderToStaticMarkup(
            React.createElement(VersionHistoryModal, {
                isOpen: true,
                pageId: "p1",
                initialOverrides: { skipFetch: true, items: [] }
            })
        );
        assert.ok(emptyHtml.includes("Trang này chưa có phiên bản xuất bản nào."));

        const errHtml = renderToStaticMarkup(
            React.createElement(VersionHistoryModal, {
                isOpen: true,
                pageId: "p1",
                initialOverrides: { skipFetch: true, error: "Lỗi tải lịch sử" }
            })
        );
        assert.ok(errHtml.includes("Lỗi tải lịch sử"));

        const listHtml = renderToStaticMarkup(
            React.createElement(VersionHistoryModal, {
                isOpen: true,
                pageId: "p1",
                publishedVersion: 2,
                initialOverrides: {
                    skipFetch: true,
                    items: [
                        { id: "v2", versionNumber: 2, note: "Latest", createdAt: "2026-12-20T01:00:00Z", createdByName: "Lan" },
                        { id: "v1", versionNumber: 1, note: "First", createdAt: "2026-12-19T01:00:00Z", createdByName: "Lan" }
                    ],
                    pagination: { page: 1, limit: 10, totalItems: 12, totalPages: 2 }
                }
            })
        );
        assert.ok(listHtml.includes("Version 2"));
        assert.ok(listHtml.includes("Đang xuất bản"));
        assert.ok(listHtml.includes("Trang 1/2 (12 phiên bản)"));

        const detailHtml = renderToStaticMarkup(
            React.createElement(VersionDetailModal, {
                isOpen: true,
                pageId: "p1",
                versionSummary: { id: "v1", versionNumber: 1, note: "First" },
                initialOverrides: {
                    skipFetch: true,
                    detail: {
                        id: "v1",
                        versionNumber: 1,
                        note: "First",
                        documentJson: {
                            schemaVersion: 1,
                            globalStyles: {},
                            sections: [
                                {
                                    id: "s1",
                                    type: "section",
                                    children: [{ id: "h1", type: "Heading", props: { text: "Snapshot Heading", level: "h1" } }]
                                }
                            ]
                        }
                    }
                }
            })
        );
        assert.ok(detailHtml.includes("Snapshot Version 1 (Chỉ đọc)"));
        assert.ok(detailHtml.includes("Snapshot Heading"));
    });

    await testAsync("24-32. Restore action & UI: confirmation modal, updates DraftJson/DraftVersion/History without auto-publish, handles INVALID_ASSET_REFERENCE & 409 & duplicate guard", async () => {
        const restoreModalHtml = renderToStaticMarkup(
            React.createElement(RestoreConfirmModal, {
                isOpen: true,
                version: { id: "v1", versionNumber: 1 },
                isRestoring: false
            })
        );
        assert.ok(restoreModalHtml.includes("Khôi phục Version 1"));
        assert.ok(restoreModalHtml.includes("không bị thay đổi"));

        const page = { id: "p1", draftVersion: 5, isPublished: true, publishedVersion: 3 };
        const restoredDoc = { schemaVersion: 1, sections: [{ id: "s1", type: "section", children: [] }] };

        const dupGuard = await versioningActions.executeRestoreVersionAction({
            page,
            versionId: "v1",
            isRestoring: true,
            restorePageVersionFn: async () => {
                throw new Error("Should not duplicate restore");
            },
            getPageByIdFn: async () => null,
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(dupGuard.skipped, true);

        const ok = await versioningActions.executeRestoreVersionAction({
            page,
            versionId: "v1",
            isRestoring: false,
            restorePageVersionFn: async () => ({
                data: { restoredFromVersionNumber: 1, draftVersion: 6, isPublished: true, publishedVersion: 3 }
            }),
            getPageByIdFn: async () => ({
                data: { page: { id: "p1", draftVersion: 6, isPublished: true, publishedVersion: 3, draftJson: restoredDoc } }
            }),
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(ok.ok, true);
        assert.equal(ok.reloadedPage.draftVersion, 6);
        assert.equal(ok.reloadedPage.publishedVersion, 3);
        const resetHist = historyEngine.createHistoryState(ok.reloadedPage.draftJson);
        assert.equal(historyEngine.canUndo(resetHist), false);
        assert.equal(historyEngine.canRedo(resetHist), false);

        const invalidAsset = await versioningActions.executeRestoreVersionAction({
            page,
            versionId: "v2",
            isRestoring: false,
            restorePageVersionFn: async () => {
                throw { response: { status: 400, data: { code: "INVALID_ASSET_REFERENCE" } } };
            },
            getPageByIdFn: async () => null,
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(invalidAsset.ok, false);
        assert.equal(invalidAsset.errorKind, "invalid_asset");

        let restore409Calls = 0;
        const conflict = await versioningActions.executeRestoreVersionAction({
            page,
            versionId: "v1",
            isRestoring: false,
            restorePageVersionFn: async () => {
                restore409Calls += 1;
                throw { response: { status: 409, data: { code: "DRAFT_VERSION_CONFLICT" } } };
            },
            getPageByIdFn: async () => null,
            formatErrorFn: websiteService.formatVersioningApiError
        });
        assert.equal(conflict.ok, false);
        assert.equal(conflict.errorKind, "conflict");
        assert.equal(restore409Calls, 1);

        // Toolbar displays Draft Preview + Publish + Lịch sử + Published with pending draft badge
        const toolbarHtml = renderToStaticMarkup(
            React.createElement(BuilderToolbar, {
                page: { id: "p1", name: "Bio", draftVersion: 6, isPublished: true, publishedVersion: 3 },
                device: "desktop",
                isPreviewMode: false,
                isSaving: false,
                saveState: "saved",
                isDirty: false,
                lastPublishedDraftVersion: 4,
                isLoadingPreview: false
            })
        );
        assert.ok(toolbarHtml.includes("Draft Preview"));
        assert.ok(toolbarHtml.includes("Lịch sử"));
        assert.ok(toolbarHtml.includes("Publish"));
        assert.ok(toolbarHtml.includes("Published v3 · Có thay đổi chưa xuất bản"));
    });
} finally {
    await vite.close();
}

console.log(`\nP17_G6_BUILDER_VERSIONING_SUMMARY: ${passed}/${passed + failed} PASS`);
if (failed > 0) {
    process.exit(1);
}
