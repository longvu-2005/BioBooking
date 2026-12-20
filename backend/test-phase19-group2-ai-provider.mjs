import assert from "node:assert/strict";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = __dirname;

const {
    AIProvider,
    GeminiProvider,
    createAIProvider,
    getSafeAiConfigSummary,
    AI_ERROR_CODES
} = require(path.join(backendRoot, "src/ai/index.js"));
const {
    createAiRateLimitMiddleware,
    resetAiRateLimitStore
} = require(path.join(backendRoot, "src/middlewares/aiRateLimitMiddleware.js"));
const { errorHandler } = require(path.join(backendRoot, "src/middlewares/errorHandler.js"));

const FAKE_SECRET_KEY = "AIzaFakeSecretKeyForUnitTestOnly123456789";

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

await test("1. Provider Factory initializes GeminiProvider and rejects unsupported providers", async () => {
    const provider = createAIProvider({
        provider: "gemini",
        geminiApiKey: FAKE_SECRET_KEY,
        clientFactory: () => ({ models: { generateContent: async () => ({ text: "ok" }) } })
    });
    assert.equal(provider instanceof AIProvider, true);
    assert.equal(provider instanceof GeminiProvider, true);
    assert.equal(provider.name, "gemini");

    assert.throws(
        () => createAIProvider({ provider: "unknown_llm" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_UNSUPPORTED_PROVIDER && err.statusCode === 500
    );
});

await test("2. Missing API key throws AI_PROVIDER_NOT_CONFIGURED (503)", async () => {
    const provider = createAIProvider({
        provider: "gemini",
        geminiApiKey: ""
    });
    await assert.rejects(
        () => provider.generateText({ prompt: "Hello" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_PROVIDER_NOT_CONFIGURED && err.statusCode === 503
    );
});

await test("3. Gemini returns valid text across response shapes", async () => {
    const p1 = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        clientFactory: () => ({
            models: {
                generateContent: async () => ({
                    text: "  Xin chào LongBio  ",
                    usageMetadata: { totalTokenCount: 12 },
                    candidates: [{ finishReason: "STOP" }]
                })
            }
        })
    });
    const res1 = await p1.generateText({ systemInstruction: "Be concise", prompt: "Hi" });
    assert.equal(res1.text, "Xin chào LongBio");
    assert.equal(res1.json, null);

    const p2 = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        clientFactory: () => ({
            models: {
                generateContent: async () => ({
                    candidates: [{ content: { parts: [{ text: "Part 1 " }, { text: "Part 2" }] } }]
                })
            }
        })
    });
    const res2 = await p2.generateText({ prompt: "Hi" });
    assert.equal(res2.text, "Part 1 Part 2");
});

await test("4. Gemini returns valid JSON (including fenced markdown JSON)", async () => {
    const provider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        clientFactory: () => ({
            models: {
                generateContent: async () => ({
                    text: "```json\n{\"ok\":true,\"sections\":[]}\n```"
                })
            }
        })
    });
    const res = await provider.generateJson({ prompt: "Generate JSON" });
    assert.deepEqual(res.json, { ok: true, sections: [] });
});

await test("5. Invalid JSON throws AI_JSON_PARSE_ERROR (422)", async () => {
    const provider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        clientFactory: () => ({
            models: {
                generateContent: async () => ({ text: "{invalid json" })
            }
        })
    });
    await assert.rejects(
        () => provider.generateJson({ prompt: "Generate JSON" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_JSON_PARSE_ERROR && err.statusCode === 422
    );
});

await test("6. Empty response throws AI_INVALID_RESPONSE (422)", async () => {
    const provider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        clientFactory: () => ({
            models: {
                generateContent: async () => ({ text: "   " })
            }
        })
    });
    await assert.rejects(
        () => provider.generateText({ prompt: "Hello" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_INVALID_RESPONSE && err.statusCode === 422
    );
});

await test("7. Timeout throws AI_TIMEOUT (504) and limits retries", async () => {
    let calls = 0;
    const provider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        timeoutMs: 1000,
        maxRetries: 1,
        clientFactory: () => ({
            models: {
                generateContent: async ({ config }) => {
                    calls += 1;
                    assert.ok(config.abortSignal);
                    const err = new Error("Request timeout");
                    err.name = "AbortError";
                    throw err;
                }
            }
        })
    });
    await assert.rejects(
        () => provider.generateText({ prompt: "Hello" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_TIMEOUT && err.statusCode === 504
    );
    assert.equal(calls, 2); // 1 initial + 1 retry
});

await test("8. Network error throws AI_NETWORK_ERROR (503) and retries once", async () => {
    let calls = 0;
    const provider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        maxRetries: 1,
        clientFactory: () => ({
            models: {
                generateContent: async () => {
                    calls += 1;
                    if (calls === 1) {
                        const netErr = new Error("fetch failed");
                        netErr.code = "ECONNRESET";
                        throw netErr;
                    }
                    return { text: "Recovered after retry" };
                }
            }
        })
    });
    const res = await provider.generateText({ prompt: "Hello" });
    assert.equal(res.text, "Recovered after retry");
    assert.equal(calls, 2);
});

await test("9. HTTP 429 / quota error throws 429 without retry", async () => {
    let calls = 0;
    const provider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        maxRetries: 2,
        clientFactory: () => ({
            models: {
                generateContent: async () => {
                    calls += 1;
                    const err = new Error("Quota exceeded for quota metric");
                    err.status = 429;
                    throw err;
                }
            }
        })
    });
    await assert.rejects(
        () => provider.generateText({ prompt: "Hello" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_QUOTA_EXCEEDED && err.statusCode === 429
    );
    assert.equal(calls, 1);
});

await test("10. Provider unavailable & Safety block handled cleanly", async () => {
    const unavailableProvider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        maxRetries: 0,
        clientFactory: () => ({
            models: {
                generateContent: async () => {
                    const err = new Error("Service unavailable");
                    err.status = 503;
                    throw err;
                }
            }
        })
    });
    await assert.rejects(
        () => unavailableProvider.generateText({ prompt: "Hello" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_PROVIDER_UNAVAILABLE && err.statusCode === 503
    );

    const safetyProvider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        clientFactory: () => ({
            models: {
                generateContent: async () => ({
                    candidates: [{ finishReason: "SAFETY" }]
                })
            }
        })
    });
    await assert.rejects(
        () => safetyProvider.generateText({ prompt: "Unsafe" }),
        (err) => err.appCode === AI_ERROR_CODES.AI_SAFETY_BLOCKED && err.statusCode === 422
    );
});

await test("11. API Key never appears in config summary, errors, or errorHandler output", async () => {
    const summary = getSafeAiConfigSummary({ geminiApiKey: FAKE_SECRET_KEY });
    assert.equal(summary.hasApiKey, true);
    assert.equal(JSON.stringify(summary).includes(FAKE_SECRET_KEY), false);

    const provider = new GeminiProvider({
        geminiApiKey: FAKE_SECRET_KEY,
        maxRetries: 0,
        clientFactory: () => ({
            models: {
                generateContent: async () => {
                    const err = new Error(`API key not valid: ${FAKE_SECRET_KEY}`);
                    err.status = 403;
                    throw err;
                }
            }
        })
    });

    let caught;
    try {
        await provider.generateText({ prompt: "Hello" });
    } catch (e) {
        caught = e;
    }
    assert.ok(caught);
    assert.equal(caught.appCode, AI_ERROR_CODES.AI_INVALID_API_KEY);
    assert.equal(caught.message.includes(FAKE_SECRET_KEY), false);

    // Verify Express errorHandler accepts AI operational errors cleanly
    let sentStatus = null;
    let sentBody = null;
    const mockRes = {
        status(code) {
            sentStatus = code;
            return this;
        },
        json(payload) {
            sentBody = payload;
            return this;
        }
    };
    errorHandler(caught, {}, mockRes, () => {});
    assert.equal(sentStatus, 503);
    assert.equal(sentBody.code, AI_ERROR_CODES.AI_INVALID_API_KEY);
    assert.equal(JSON.stringify(sentBody).includes(FAKE_SECRET_KEY), false);
});

await test("12. Mock Provider swaps cleanly & AI rate limit middleware enforces per-user limit", async () => {
    class MockProvider extends AIProvider {
        get name() {
            return "mock";
        }
        async generateText({ prompt }) {
            return { provider: "mock", model: "mock-1", text: `echo:${prompt}`, json: null };
        }
        async generateJson() {
            return { provider: "mock", model: "mock-1", text: "{\"mock\":true}", json: { mock: true } };
        }
    }

    const mock = createAIProvider({
        provider: "mock",
        customProviders: { mock: () => new MockProvider() }
    });
    const out = await mock.generateJson({ prompt: "test" });
    assert.equal(out.provider, "mock");
    assert.deepEqual(out.json, { mock: true });

    // AI Rate limit middleware test
    resetAiRateLimitStore();
    const mw = createAiRateLimitMiddleware({
        forceEnable: true,
        rateLimitWindowMs: 60000,
        rateLimitMaxRequests: 2
    });
    let nextCalls = 0;
    const req = { user: { id: "owner-1" }, ip: "127.0.0.1" };
    const headers = {};
    let resStatus = null;
    let resJson = null;
    const res = {
        set(k, v) { headers[k] = v; },
        status(c) { resStatus = c; return this; },
        json(b) { resJson = b; return this; }
    };

    mw(req, res, () => { nextCalls += 1; });
    mw(req, res, () => { nextCalls += 1; });
    mw(req, res, () => { nextCalls += 1; });

    assert.equal(nextCalls, 2);
    assert.equal(resStatus, 429);
    assert.equal(resJson.code, "AI_RATE_LIMITED");
    assert.ok(Number(headers["Retry-After"]) >= 1);
    resetAiRateLimitStore();
});

console.log(`\nP19_G2_AI_PROVIDER_SUMMARY: ${passed}/12 PASS`);
