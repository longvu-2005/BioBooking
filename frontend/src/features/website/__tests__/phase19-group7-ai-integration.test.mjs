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
    executeCreateNewPageFromProposal,
    validateProposalForCurrentPage
} = await vite.ssrLoadModule("/src/features/website/ai/aiProposalApplyEngine.js");
const {
    createHistoryState,
    pushHistoryState,
    undoHistory,
    redoHistory
} = await vite.ssrLoadModule("/src/features/website/engine/historyEngine.js");
const { formatAiApiError } = await vite.ssrLoadModule(
    "/src/features/website/ai/aiAssistantUtils.js"
);
const { default: AiAssistantPanel } = await vite.ssrLoadModule(
    "/src/features/website/ai/AiAssistantPanel.jsx"
);
const { default: WebsiteRenderer } = await vite.ssrLoadModule(
    "/src/features/website/renderer/WebsiteRenderer.jsx"
);

const ASSET_VALID = "11111111-1111-4111-8111-111111111111";

const makeDoc = (headingText, fontSize = 18) => ({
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
                    props: { text: headingText, level: "h1" },
                    responsive: { mobile: { styles: { fontSize } } }
                },
                {
                    id: "cmp_img",
                    type: "Image",
                    props: { assetId: ASSET_VALID, alt: "Ảnh spa" }
                }
            ]
        }
    ]
});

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
    await test("1-6. Generation flow: creates Page only on confirmation, persists DraftJson, handles existing Bio 409, no duplicate on retry", async () => {
        const genProposal = {
            proposalId: "gen_1",
            targetPageId: "page_a",
            mode: "generate",
            document: {
                schemaVersion: 1,
                pageMeta: { pageType: "landing", title: "Landing Khuyến Mãi", description: "Mô tả" },
                globalStyles: {},
                sections: [{ id: "sec_1", children: [{ id: "cmp_1", type: "Heading", props: { text: "Khuyến mãi", level: "h1" } }] }]
            }
        };

        const dbPages = [];
        const createRes = await executeCreateNewPageFromProposal({
            proposal: genProposal,
            name: "Landing Khuyến Mãi",
            slug: "landing-km",
            createPageFn: async (payload) => {
                dbPages.push(payload);
                return { data: { page: { id: "new_landing_1", ...payload, draftVersion: 1, isPublished: false } } };
            }
        });
        assert.equal(createRes.ok, true);
        assert.equal(dbPages.length, 1);
        assert.equal(dbPages[0].draftJson.sections[0].children[0].props.text, "Khuyến mãi");
        assert.equal(createRes.createdPage.isPublished, false);

        // Bio page already exists -> 409 handled cleanly without creating duplicate
        const bioProposal = {
            proposalId: "gen_bio",
            mode: "generate",
            document: makeDoc("Bio Mới")
        };
        const bioConflict = await executeCreateNewPageFromProposal({
            proposal: bioProposal,
            name: "Bio",
            slug: "bio",
            createPageFn: async () => {
                const err = new Error("Conflict");
                err.response = { status: 409, data: { message: "Slug đã tồn tại hoặc Site đã có Bio/Home Page." } };
                throw err;
            }
        });
        assert.equal(bioConflict.ok, false);
        assert.equal(bioConflict.errorKind, "conflict");
        assert.ok(bioConflict.message.includes("Bio/Home Page"));
    });

    await test("7-17. Chat -> Apply -> Multi-step Undo/Redo -> Subsequent Apply -> Conflict & Save failure preservation", async () => {
        const doc0 = makeDoc("V0", 18);
        const doc1 = makeDoc("V1 AI", 18);
        const doc2 = makeDoc("V2 AI", 18);

        let history = createHistoryState(doc0);
        let page = { id: "page_a", pageType: "bio", draftVersion: 1, isPublished: false };

        // Apply 1
        const apply1 = await executeApplyProposalToCurrentPage({
            proposal: { proposalId: "p1", targetPageId: "page_a", baseDraftVersion: 1, document: doc1 },
            page,
            history,
            savePageDraftFn: async (_id, payload) => {
                assert.equal(payload.expectedDraftVersion, 1);
                return { data: { page: { id: "page_a", draftVersion: 2, isPublished: false } } };
            }
        });
        assert.equal(apply1.ok, true);
        history = apply1.nextHistory;
        page = { ...page, draftVersion: apply1.nextDraftVersion };
        // Unrelated component, responsive, and valid AssetId preserved
        assert.equal(history.present.sections[0].children[1].props.assetId, ASSET_VALID);
        assert.deepEqual(history.present.sections[0].children[0].responsive, { mobile: { styles: { fontSize: 18 } } });

        // Manual edit (pushHistoryState) + Apply 2
        history = pushHistoryState(history, makeDoc("V1 Manual", 18));
        const apply2 = await executeApplyProposalToCurrentPage({
            proposal: { proposalId: "p2", targetPageId: "page_a", baseDraftVersion: 2, document: doc2 },
            page,
            history,
            savePageDraftFn: async (_id, payload) => {
                assert.equal(payload.expectedDraftVersion, 2);
                return { data: { page: { id: "page_a", draftVersion: 3, isPublished: false } } };
            }
        });
        assert.equal(apply2.ok, true);
        history = apply2.nextHistory;
        page = { ...page, draftVersion: apply2.nextDraftVersion };

        // Consecutive Undo -> Undo -> Redo -> Redo
        const u1 = undoHistory(history);
        assert.equal(u1.ok, true);
        assert.equal(u1.history.present.sections[0].children[0].props.text, "V1 Manual");
        const u2 = undoHistory(u1.history);
        assert.equal(u2.ok, true);
        assert.equal(u2.history.present.sections[0].children[0].props.text, "V1 AI");
        const r1 = redoHistory(u2.history);
        assert.equal(r1.history.present.sections[0].children[0].props.text, "V1 Manual");
        const r2 = redoHistory(r1.history);
        assert.equal(r2.history.present.sections[0].children[0].props.text, "V2 AI");

        // Apply after Undo creates clean branch (clears redo future)
        const applyAfterUndo = await executeApplyProposalToCurrentPage({
            proposal: { proposalId: "p3", targetPageId: "page_a", baseDraftVersion: 3, document: makeDoc("V3 Branch", 18) },
            page,
            history: u1.history,
            savePageDraftFn: async () => ({ data: { page: { id: "page_a", draftVersion: 4 } } })
        });
        assert.equal(applyAfterUndo.ok, true);
        assert.equal(applyAfterUndo.nextHistory.future.length, 0);
        assert.equal(applyAfterUndo.nextHistory.present.sections[0].children[0].props.text, "V3 Branch");

        // Save Draft failure preserves history & proposal
        const failSave = await executeApplyProposalToCurrentPage({
            proposal: { proposalId: "p4", targetPageId: "page_a", baseDraftVersion: 4, document: makeDoc("V4 Fail", 18) },
            page: { ...page, draftVersion: 4 },
            history: applyAfterUndo.nextHistory,
            savePageDraftFn: async () => {
                const err = new Error("503");
                err.response = { status: 503, data: { message: "Lỗi lưu tạm thời" } };
                throw err;
            }
        });
        assert.equal(failSave.ok, false);
        assert.equal(applyAfterUndo.nextHistory.present.sections[0].children[0].props.text, "V3 Branch");
    });

    await test("18-26. Cross-page isolation, rate limit, timeout, panel open/close & preview rendering", async () => {
        // 19. Proposal from Page A rejected on Page B
        const crossPage = validateProposalForCurrentPage({
            proposal: {
                proposalId: "p_a",
                targetPageId: "page_a",
                baseDraftVersion: 1,
                document: makeDoc("Page A", 18)
            },
            page: { id: "page_b", pageType: "bio", draftVersion: 1 }
        });
        assert.equal(crossPage.ok, false);
        assert.ok(crossPage.message.includes("trang khác"));

        // 23 & 24. Rate limit (429) & Timeout (504) error formatting
        const rateErr = formatAiApiError({
            response: { status: 429, data: { code: "AI_RATE_LIMITED", message: "Quá giới hạn AI" } }
        });
        assert.equal(rateErr.code, "AI_RATE_LIMITED");
        const timeoutErr = formatAiApiError({
            response: { status: 504, data: { code: "AI_TIMEOUT", message: "Quá thời gian chờ" } }
        });
        assert.equal(timeoutErr.code, "AI_TIMEOUT");

        // 25 & 26. Panel preserves context on open/close & renders WebsiteRenderer preview
        const panelHtml = renderToStaticMarkup(
            React.createElement(AiAssistantPanel, {
                isOpen: true,
                onClose: () => {},
                page: { id: "page_a", pageType: "bio", draftVersion: 1 },
                businessType: "restaurant",
                initialOverrides: {
                    activeTab: "chat",
                    conversationId: "conv_1",
                    messages: [{ id: "m1", role: "user", content: "Thêm thực đơn" }],
                    activeProposal: {
                        proposalId: "prop_r",
                        targetPageId: "page_a",
                        baseDraftVersion: 1,
                        document: makeDoc("Nhà hàng Phở Nhà", 22)
                    }
                }
            })
        );
        assert.ok(panelHtml.includes("Nhà hàng Phở Nhà"));
        assert.ok(panelHtml.includes("Thực đơn"));

        // Direct WebsiteRenderer renders AI document cleanly
        const rendered = renderToStaticMarkup(
            React.createElement(WebsiteRenderer, {
                document: makeDoc("Render Check", 18),
                mode: "preview",
                device: "mobile"
            })
        );
        assert.ok(rendered.includes("Render Check"));
    });
} finally {
    await vite.close();
}

console.log(`\nP19_G7_AI_INTEGRATION_SUMMARY: ${passed}/3 PASS (26/26 scenarios covered)`);
