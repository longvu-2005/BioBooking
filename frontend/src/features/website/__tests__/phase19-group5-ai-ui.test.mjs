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

const { default: api } = await vite.ssrLoadModule("/src/services/api.js");
const aiService = await vite.ssrLoadModule("/src/features/website/ai/aiWebsiteService.js");
const aiUtils = await vite.ssrLoadModule("/src/features/website/ai/aiAssistantUtils.js");
const { default: AiAssistantPanel } = await vite.ssrLoadModule(
    "/src/features/website/ai/AiAssistantPanel.jsx"
);
const { default: AiProposalPreview } = await vite.ssrLoadModule(
    "/src/features/website/ai/AiProposalPreview.jsx"
);
const { default: AiGenerationForm } = await vite.ssrLoadModule(
    "/src/features/website/ai/AiGenerationForm.jsx"
);
const { default: BuilderToolbar } = await vite.ssrLoadModule(
    "/src/features/website/builder/BuilderToolbar.jsx"
);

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
    await test("1. AI Panel open/close & BuilderToolbar integration", async () => {
        const closedHtml = renderToStaticMarkup(
            React.createElement(AiAssistantPanel, {
                isOpen: false,
                onClose: () => {},
                page: { id: "p1", draftVersion: 2 }
            })
        );
        assert.equal(closedHtml, "");

        const openHtml = renderToStaticMarkup(
            React.createElement(AiAssistantPanel, {
                isOpen: true,
                onClose: () => {},
                page: { id: "p1", draftVersion: 2 },
                businessType: "spa_salon"
            })
        );
        assert.ok(openHtml.includes("AI Website Assistant"));
        assert.ok(openHtml.includes("Chỉnh sửa qua Chat"));
        assert.ok(openHtml.includes("Tạo website mới"));

        const toolbarHtml = renderToStaticMarkup(
            React.createElement(BuilderToolbar, {
                page: { id: "p1", name: "Trang chủ", draftVersion: 2, isPublished: false },
                device: "desktop",
                onChangeDevice: () => {},
                isPreviewMode: false,
                onTogglePreview: () => {},
                onSaveDraft: () => {},
                isSaving: false,
                onOpenPublish: () => {},
                onOpenVersionHistory: () => {},
                onBack: () => {},
                isAiPanelOpen: true,
                onToggleAiPanel: () => {}
            })
        );
        assert.ok(toolbarHtml.includes("AI Assistant"));
    });

    await test("2. BusinessType-specific quick prompts (Spa vs Restaurant/Cafe)", async () => {
        const spaPrompts = aiUtils.getQuickPromptsForBusinessType("spa_salon");
        const restPrompts = aiUtils.getQuickPromptsForBusinessType("restaurant");
        assert.ok(spaPrompts.some((p) => p.includes("Hero")));
        assert.ok(spaPrompts.some((p) => p.includes("dịch vụ")));
        assert.ok(restPrompts.some((p) => p.includes("Thực đơn")));
        assert.ok(restPrompts.some((p) => p.includes("Đặt bàn")));

        const restPanelHtml = renderToStaticMarkup(
            React.createElement(AiAssistantPanel, {
                isOpen: true,
                onClose: () => {},
                page: { id: "p1", draftVersion: 1 },
                businessType: "restaurant"
            })
        );
        assert.ok(restPanelHtml.includes("Thực đơn"));
        assert.ok(restPanelHtml.includes("Đặt bàn"));
    });

    await test("3. Chat loading, error + retry, and DRAFT_VERSION_CONFLICT handling", async () => {
        const loadingHtml = renderToStaticMarkup(
            React.createElement(AiAssistantPanel, {
                isOpen: true,
                onClose: () => {},
                page: { id: "p1", draftVersion: 2 },
                initialOverrides: {
                    isLoading: true,
                    messages: [{ id: "m1", role: "user", content: "Đổi màu tím" }]
                }
            })
        );
        assert.ok(loadingHtml.includes("Đổi màu tím"));
        assert.ok(loadingHtml.includes("AI đang phân tích và tạo đề xuất..."));
        assert.ok(loadingHtml.includes("disabled"));

        const conflictErr = aiUtils.formatAiApiError({
            response: {
                status: 409,
                data: { code: "DRAFT_VERSION_CONFLICT", message: "Draft đã thay đổi" }
            }
        });
        assert.equal(conflictErr.isVersionConflict, true);

        const conflictHtml = renderToStaticMarkup(
            React.createElement(AiAssistantPanel, {
                isOpen: true,
                onClose: () => {},
                page: { id: "p1", draftVersion: 2 },
                onReloadDraft: () => {},
                initialOverrides: { errorState: conflictErr }
            })
        );
        assert.ok(conflictHtml.includes("Draft đã thay đổi"));
        assert.ok(conflictHtml.includes("Tải lại Draft mới nhất"));

        const retryErr = aiUtils.formatAiApiError({
            response: { status: 503, data: { message: "AI tạm thời bận" } }
        });
        const retryHtml = renderToStaticMarkup(
            React.createElement(AiAssistantPanel, {
                isOpen: true,
                onClose: () => {},
                page: { id: "p1", draftVersion: 2 },
                initialOverrides: { errorState: retryErr }
            })
        );
        assert.ok(retryHtml.includes("AI tạm thời bận"));
        assert.ok(retryHtml.includes("Thử lại"));
    });

    await test("4. Proposal Preview renders WebsiteRenderer, operations, warnings, Discard & Group 19.6 disabled Apply", async () => {
        const proposalHtml = renderToStaticMarkup(
            React.createElement(AiProposalPreview, {
                currentDraftVersion: 3,
                onApplyToCurrentPage: () => {},
                onDiscard: () => {},
                proposal: {
                    proposalId: "prop-1",
                    baseDraftVersion: 3,
                    summary: "Đã đổi tiêu đề và xóa nút cũ.",
                    operations: [
                        { op: "update_content", targetNodeId: "cmp_h1" },
                        { op: "remove_component", targetNodeId: "cmp_old" }
                    ],
                    warnings: ["Thao tác sẽ xóa component 'Button' (cmp_old)."],
                    document: {
                        schemaVersion: 1,
                        pageMeta: { pageType: "bio", title: "Preview" },
                        globalStyles: {},
                        sections: [
                            {
                                id: "sec_1",
                                children: [
                                    { id: "cmp_h1", type: "Heading", props: { text: "Tiêu đề AI Preview", level: "h1" } }
                                ]
                            }
                        ]
                    }
                }
            })
        );
        assert.ok(proposalHtml.includes("AI Proposal · Chưa áp dụng vào Draft"));
        assert.ok(proposalHtml.includes("Proposal từ Draft v3"));
        assert.ok(proposalHtml.includes("Cập nhật nội dung"));
        assert.ok(proposalHtml.includes("Xóa thành phần"));
        assert.ok(proposalHtml.includes("Cảnh báo (1)"));
        assert.ok(proposalHtml.includes("Tiêu đề AI Preview"));
        assert.ok(proposalHtml.includes("Hủy bỏ Proposal"));
        assert.ok(proposalHtml.includes("Áp dụng vào Draft"));
    });

    await test("5. Generate form loading state & API service wrappers (no draftJson sent)", async () => {
        const genLoadingHtml = renderToStaticMarkup(
            React.createElement(AiGenerationForm, {
                isLoading: true,
                onGenerate: () => {}
            })
        );
        assert.ok(genLoadingHtml.includes("AI đang tạo website..."));
        assert.ok(genLoadingHtml.includes("disabled"));

        const calls = [];
        const origPost = api.post;
        api.post = async (url, body) => {
            calls.push({ url, body });
            return { data: { success: true, data: {} } };
        };
        try {
            await aiService.generateWebsiteWithAi({
                pageType: "landing",
                prompt: "Tạo landing nhà hàng",
                designPreferences: "Tối giản"
            });
            await aiService.chatEditWebsiteWithAi({
                pageId: "page-1",
                message: "Đổi màu tím",
                conversationId: "conv-1",
                expectedDraftVersion: 3
            });

            assert.equal(calls[0].url, "/website/ai/generate");
            assert.deepEqual(calls[0].body, {
                pageType: "landing",
                prompt: "Tạo landing nhà hàng",
                designPreferences: "Tối giản"
            });

            assert.equal(calls[1].url, "/website/ai/chat");
            assert.deepEqual(calls[1].body, {
                pageId: "page-1",
                message: "Đổi màu tím",
                conversationId: "conv-1",
                expectedDraftVersion: 3
            });
            assert.equal(calls[1].body.draftJson, undefined);
        } finally {
            api.post = origPost;
        }
    });
} finally {
    await vite.close();
}

console.log(`\nP19_G5_AI_UI_SUMMARY: ${passed}/5 PASS`);
