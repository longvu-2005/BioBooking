import assert from "node:assert/strict";
import { createServer } from "vite";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { MemoryRouter } from "react-router-dom";
import {
    BIO_TYPE_OPTIONS,
    FIRST_BIO_STEPS,
    buildOnboardingProfilePayload,
    getBioPreviewSuggestions,
    inferBioTypeOptionFromProfile,
    slugifyShopName
} from "./src/features/onboarding/firstBioConfig.js";
import {
    getFirstBioOnboardingStorageKey,
    isFirstBioOnboardingInProgress,
    normalizeFirstBioOnboardingState
} from "./src/context/authContextObject.js";

let passed = 0;
const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
};

await test("Group 2: 6-step First Bio config and 5 Bio type options", () => {
    assert.equal(FIRST_BIO_STEPS.length, 6);
    assert.equal(BIO_TYPE_OPTIONS.length, 5);
    const ids = BIO_TYPE_OPTIONS.map((item) => item.id);
    assert.deepEqual(ids, ["spa_salon", "restaurant", "cafe", "shop", "personal_brand"]);

    const shopPayload = buildOnboardingProfilePayload(
        { shopName: "Tiệm Nhà Nắng", slug: "tiem-nha-nang", bio: "Phụ kiện thủ công" },
        "shop"
    );
    assert.equal(shopPayload.businessType, "personal_brand");
    assert.deepEqual(shopPayload.enabledModules, []);
    assert.equal(shopPayload.shopName, "Tiệm Nhà Nắng");
    assert.equal(shopPayload.slug, "tiem-nha-nang");

    const restaurantPayload = buildOnboardingProfilePayload(
        { shopName: "Bếp Nhà Mộc", slug: "bep-nha-moc" },
        "restaurant"
    );
    assert.equal(restaurantPayload.businessType, "restaurant");
    assert.deepEqual(restaurantPayload.enabledModules, ["menu_catalog", "table_reservation"]);
});

await test("Group 2/3: slugifyShopName and preview suggestions", () => {
    assert.equal(slugifyShopName("Đẹp Spa & Salon Quận 1"), "dep-spa-salon-quan-1");
    const tips = getBioPreviewSuggestions({ shopName: "Test", bio: "", avatarUrl: "", address: "" });
    assert.equal(tips.length, 3);
    const noTips = getBioPreviewSuggestions({
        bio: "Mô tả",
        avatarUrl: "/api/website/assets/1/file",
        address: "123 Lê Lợi"
    });
    assert.equal(noTips.length, 0);
});

await test("Group 4: Draft resume & onboarding guard state helpers", () => {
    assert.equal(getFirstBioOnboardingStorageKey("acc-1"), "longbio_first_bio_onboarding_acc-1");
    assert.deepEqual(
        normalizeFirstBioOnboardingState({ profileId: "p-1", step: 99, bioTypeOption: "cafe" }),
        { profileId: "p-1", step: 6, bioTypeOption: "cafe", isPublished: false }
    );

    const owner = { id: "acc-1", role: "owner" };
    // Backend-driven cross-device recovery (no localStorage needed!)
    assert.equal(
        isFirstBioOnboardingInProgress({
            user: owner,
            profilesLoading: false,
            profiles: [{ id: "p-1", slug: "demo", onboardingStatus: "in_progress", onboardingStep: 4 }],
            onboardingState: null
        }),
        true
    );
    // Completed profile on backend overrides stale localStorage
    assert.equal(
        isFirstBioOnboardingInProgress({
            user: owner,
            profilesLoading: false,
            profiles: [{ id: "p-1", slug: "demo", onboardingStatus: "completed", onboardingStep: null }],
            onboardingState: { profileId: "p-1", step: 4, isPublished: false }
        }),
        false
    );
    // Active draft in progress -> stay in /onboarding
    assert.equal(
        isFirstBioOnboardingInProgress({
            user: owner,
            profilesLoading: false,
            profiles: [{ id: "p-1", slug: "demo", onboardingStatus: "in_progress" }],
            onboardingState: { profileId: "p-1", step: 4, isPublished: false }
        }),
        true
    );
    // Existing owner without onboarding marker -> never forced back to /onboarding
    assert.equal(
        isFirstBioOnboardingInProgress({
            user: owner,
            profilesLoading: false,
            profiles: [{ id: "p-1", slug: "demo" }],
            onboardingState: null
        }),
        false
    );
    // Published onboarding state -> ready for /dashboard
    assert.equal(
        isFirstBioOnboardingInProgress({
            user: owner,
            profilesLoading: false,
            profiles: [{ id: "p-1", slug: "demo" }],
            onboardingState: { profileId: "p-1", step: 6, isPublished: true }
        }),
        false
    );
    assert.equal(
        inferBioTypeOptionFromProfile({ businessType: "personal_brand" }, "shop"),
        "shop"
    );
});

const vite = await createServer({
    root: import.meta.dirname,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "error"
});

try {
    await test("Group 5: Business-type-aware BioCompletionChecklistCard SSR & steps", async () => {
        const mod = await vite.ssrLoadModule(
            "/src/features/dashboard/components/bioCompletionUtils.js"
        );
        const spaSteps = mod.getBioCompletionSteps({
            id: "p-spa",
            businessType: "spa_salon",
            enabledModules: ["service_booking"],
            slug: "glow-spa",
            bio: "Spa",
            avatarUrl: "https://example.com/a.png"
        });
        assert.ok(spaSteps.some((s) => s.id === "services"));
        assert.ok(!spaSteps.some((s) => s.id === "menu"));

        const cafeSteps = mod.getBioCompletionSteps({
            id: "p-cafe",
            businessType: "cafe",
            enabledModules: ["menu_catalog", "table_reservation"],
            slug: "hien-cafe"
        });
        assert.ok(cafeSteps.some((s) => s.id === "menu"));
        assert.ok(!cafeSteps.some((s) => s.id === "services"));

        const personalSteps = mod.getBioCompletionSteps({
            id: "p-pb",
            businessType: "personal_brand",
            enabledModules: [],
            slug: "minh-anh"
        });
        assert.ok(!personalSteps.some((s) => s.id === "services"));
        assert.ok(!personalSteps.some((s) => s.id === "menu"));
        assert.ok(personalSteps.some((s) => s.id === "public-view"));
    });

    await test("Group 2 & 5: OnboardingPage & ProfilePreview SSR smoke render", async () => {
        const { AuthContext } = await vite.ssrLoadModule("/src/context/authContextObject.js");
        const OnboardingPage = (await vite.ssrLoadModule("/src/features/onboarding/OnboardingPage.jsx"))
            .default;

        const html = renderToStaticMarkup(
            React.createElement(
                MemoryRouter,
                { initialEntries: ["/onboarding"] },
                React.createElement(
                    AuthContext.Provider,
                    {
                        value: {
                            user: { id: "acc-test", fullName: "Long", role: "owner" },
                            profiles: [],
                            activeProfile: null,
                            firstBioOnboardingState: null,
                            setFirstBioOnboardingProgress: () => {},
                            clearFirstBioOnboardingProgress: () => {},
                            refreshProfiles: async () => [],
                            logout: () => {}
                        }
                    },
                    React.createElement(OnboardingPage)
                )
            )
        );
        assert.ok(html.includes("Chào mừng bạn đến với LongBio"));
        assert.ok(html.includes("Bắt đầu tạo Bio"));
    });
} finally {
    await vite.close();
}

console.log(`ALL PHASE 23 FRONTEND TESTS PASSED (${passed}/${passed})`);
