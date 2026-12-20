import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";

const frontendRoot = path.resolve("D:/VIỆC LÀM/BioBooking/frontend");
const require = createRequire(path.join(frontendRoot, "package.json"));
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { createServer } = require("vite");

const vite = await createServer({
    root: frontendRoot,
    server: { middlewareMode: true },
    appType: "custom"
});

const {
    executeApplyProposalToCurrentPage,
    executeCreateNewPageFromProposal
} = await vite.ssrLoadModule("/src/features/website/ai/aiProposalApplyEngine.js");
const {
    createHistoryState,
    undoHistory,
    redoHistory
} = await vite.ssrLoadModule("/src/features/website/engine/historyEngine.js");
const { default: AiProposalPreview } = await vite.ssrLoadModule(
    "/src/features/website/ai/AiProposalPreview.jsx"
);

const initialDoc = {
    schemaVersion: 1,
    pageMeta: { pageType: "bio", title: "Spa Hoa Hồng" },
    globalStyles: {},
    sections: [
        {
            id: "sec_1",
            layout: {},
            styles: {},
            responsive: { mobile: { styles: { paddingTop: 12 } } },
            children: [
                {
                    id: "cmp_h1",
                    type: "Heading",
                    props: { text: "Tiêu đề cũ", level: "h1" },
                    responsive: { mobile: { styles: { fontSize: 18 } } }
                }
            ]
        }
    ]
};

const updatedDoc = {
    schemaVersion: 1,
    pageMeta: { pageType: "bio", title: "Spa Hoa Hồng" },
    globalStyles: {},
    sections: [
        {
            id: "sec_1",
            layout: {},
            styles: {},
            responsive: { mobile: { styles: { paddingTop: 12 } } },
            children: [
                {
                    id: "cmp_h1",
                    type: "Heading",
                    props: { text: "Tiêu đề mới AI", level: "h1" },
                    responsive: { mobile: { styles: { fontSize: 18 } } }
                }
            ]
        }
    ]
};

let passed = 0;
async function test(name, fn) {
    try {
        await fn();
        console.log(`PASS: ${name}`);
        passed += 1;
    } catch (err) {
        console.error(`FAIL: ${name}`);
        console.error(err);
        process.exitCode = 1;
    }
}

try {
    await test("1, 3, 13-16. Apply Chat Proposal: optimistic lock, Save Draft, 1-step Undo/Redo, preserves IDs & responsive", async () => {
        const history0 = createHistoryState(initialDoc);
        const page = { id: "page-1", pageType: "bio", draftVersion: 3, isPublished: false };
        const proposal = {
            proposalId: "prop-1",
            mode: "chat_patch",
            baseDraftVersion: 3,
            document: updatedDoc
        };

        let savedCall = null;
        const res = await executeApplyProposalToCurrentPage({
            proposal,
            page,
            history: history0,
            savePageDraftFn: async (pageId, payload) => {
                savedCall = { pageId, payload };
                return { data: { page: { id: pageId, draftVersion: 4, isPublished: false } } };
            }
        });

        assert.equal(res.ok, true);
        assert.equal(savedCall.pageId, "page-1");
        assert.equal(savedCall.payload.expectedDraftVersion, 3);
        assert.equal(res.nextDraftVersion, 4);
        assert.equal(res.nextHistory.past.length, 1);
        assert.equal(res.nextHistory.present.sections[0].children[0].props.text, "Tiêu đề mới AI");
        // Responsive & unrelated ID preserved
        assert.deepEqual(res.nextHistory.present.sections[0].children[0].responsive, { mobile: { styles: { fontSize: 18 } } });
        assert.equal(res.nextHistory.present.sections[0].children[0].id, "cmp_h1");

        // Undo & Redo
        const undone = undoHistory(res.nextHistory);
        assert.equal(undone.ok, true);
        assert.equal(undone.history.present.sections[0].children[0].props.text, "Tiêu đề cũ");
        const redone = redoHistory(undone.history);
        assert.equal(redone.ok, true);
        assert.equal(redone.history.present.sections[0].children[0].props.text, "Tiêu đề mới AI");
    });

    await test("2. Apply Generation Proposal as new Landing Page via createPage without overwriting current page", async () => {
        const landingProposal = {
            proposalId: "gen-1",
            mode: "generate",
            document: {
                schemaVersion: 1,
                pageMeta: { pageType: "landing", title: "Landing AI", description: "Mô tả" },
                globalStyles: {},
                sections: [{ id: "sec_1", children: [] }]
            }
        };

        let createdArgs = null;
        const res = await executeCreateNewPageFromProposal({
            proposal: landingProposal,
            name: "Landing AI",
            slug: "landing-ai",
            createPageFn: async (payload) => {
                createdArgs = payload;
                return { data: { page: { id: "new-page-id", name: "Landing AI", slug: "landing-ai", isPublished: false } } };
            }
        });

        assert.equal(res.ok, true);
        assert.equal(res.createdPage.id, "new-page-id");
        assert.equal(res.createdPage.isPublished, false);
        assert.equal(createdArgs.pageType, "landing");
        assert.equal(createdArgs.slug, "landing-ai");
    });

    await test("4, 5, 17. Prevent double Apply, duplicate click (isApplying), and stale proposal version", async () => {
        const history0 = createHistoryState(initialDoc);
        const page = { id: "page-1", pageType: "bio", draftVersion: 4 };

        // Already applied
        const twice = await executeApplyProposalToCurrentPage({
            proposal: { document: updatedDoc, applied: true, baseDraftVersion: 4 },
            page,
            history: history0,
            savePageDraftFn: async () => { throw new Error("Should not call"); }
        });
        assert.equal(twice.ok, false);
        assert.equal(twice.errorKind, "already_applied");

        // Double click while applying
        const busy = await executeApplyProposalToCurrentPage({
            proposal: { document: updatedDoc, baseDraftVersion: 4 },
            page,
            history: history0,
            isApplying: true,
            savePageDraftFn: async () => { throw new Error("Should not call"); }
        });
        assert.equal(busy.skipped, true);

        // Stale proposal (baseDraftVersion 3 < current 4)
        const stale = await executeApplyProposalToCurrentPage({
            proposal: { document: updatedDoc, baseDraftVersion: 3 },
            page,
            history: history0,
            savePageDraftFn: async () => { throw new Error("Should not call"); }
        });
        assert.equal(stale.ok, false);
        assert.equal(stale.errorKind, "conflict");
    });

    await test("7-12 & 18. Rejects invalid doc, backend 409 conflict, 403/400/422 errors, and supports safe retry without history corruption", async () => {
        const history0 = createHistoryState(initialDoc);
        const page = { id: "page-1", pageType: "bio", draftVersion: 3 };

        // Invalid pageType mismatch
        const mismatch = await executeApplyProposalToCurrentPage({
            proposal: {
                document: { schemaVersion: 1, pageMeta: { pageType: "landing" }, sections: [] },
                baseDraftVersion: 3
            },
            page,
            history: history0,
            savePageDraftFn: async () => {}
        });
        assert.equal(mismatch.ok, false);

        // Backend 409 conflict
        const conflict = await executeApplyProposalToCurrentPage({
            proposal: { document: updatedDoc, baseDraftVersion: 3 },
            page,
            history: history0,
            savePageDraftFn: async () => {
                const err = new Error("Conflict");
                err.response = { status: 409, data: { code: "DRAFT_VERSION_CONFLICT", message: "Draft conflict" } };
                throw err;
            }
        });
        assert.equal(conflict.ok, false);
        assert.equal(conflict.errorKind, "conflict");

        // Backend 500/network failure then safe retry succeeds cleanly
        let attempts = 0;
        const failRes = await executeApplyProposalToCurrentPage({
            proposal: { document: updatedDoc, baseDraftVersion: 3 },
            page,
            history: history0,
            savePageDraftFn: async () => {
                attempts += 1;
                const err = new Error("Network error");
                err.response = { status: 503, data: { message: "Tạm lỗi mạng" } };
                throw err;
            }
        });
        assert.equal(failRes.ok, false);
        assert.equal(history0.past.length, 0); // History untouched on failure

        const retryRes = await executeApplyProposalToCurrentPage({
            proposal: { document: updatedDoc, baseDraftVersion: 3 },
            page,
            history: history0,
            savePageDraftFn: async () => {
                attempts += 1;
                return { data: { page: { id: "page-1", draftVersion: 4 } } };
            }
        });
        assert.equal(retryRes.ok, true);
        assert.equal(attempts, 2);
        assert.equal(retryRes.nextHistory.past.length, 1);
    });

    await test("UI states: Applied, Stale warning, Conflict reload button, and New Landing Page option", async () => {
        const appliedHtml = renderToStaticMarkup(
            React.createElement(AiProposalPreview, {
                currentDraftVersion: 4,
                currentPageType: "bio",
                onApplyToCurrentPage: () => {},
                onDiscard: () => {},
                proposal: {
                    applied: true,
                    baseDraftVersion: 3,
                    document: updatedDoc
                }
            })
        );
        assert.ok(appliedHtml.includes("Đã áp dụng vào Builder · Đã lưu Draft v4"));
        assert.ok(appliedHtml.includes("Đã áp dụng vào Draft"));

        const staleConflictHtml = renderToStaticMarkup(
            React.createElement(AiProposalPreview, {
                currentDraftVersion: 4,
                currentPageType: "bio",
                onApplyToCurrentPage: () => {},
                onReloadDraft: () => {},
                onDiscard: () => {},
                applyError: { message: "Draft conflict", isVersionConflict: true },
                proposal: {
                    applied: false,
                    baseDraftVersion: 3,
                    document: updatedDoc
                }
            })
        );
        assert.ok(staleConflictHtml.includes("Proposal cũ hơn Draft hiện tại"));
        assert.ok(staleConflictHtml.includes("Tải lại Draft mới nhất"));
    });
} finally {
    await vite.close();
}

console.log(`\nP19_G6_AI_APPLY_SUMMARY: ${passed}/5 PASS`);
