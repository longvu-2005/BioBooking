const crypto = require("crypto");

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SESSIONS = 500;
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const MAX_MESSAGES_PER_SESSION = 20;

const sessions = new Map();

const purgeExpiredSessions = (now = Date.now()) => {
    for (const [id, session] of sessions.entries()) {
        if (now - session.updatedAt > SESSION_TTL_MS) {
            sessions.delete(id);
        }
    }
};

const evictOldestIfNeeded = () => {
    while (sessions.size >= MAX_SESSIONS) {
        const oldestKey = sessions.keys().next().value;
        if (!oldestKey) break;
        sessions.delete(oldestKey);
    }
};

const getOrCreateConversation = ({ conversationId = null, accountId, profileId, pageId }) => {
    const now = Date.now();
    purgeExpiredSessions(now);

    const normAccount = String(accountId).toLowerCase();
    const normProfile = String(profileId).toLowerCase();
    const normPage = String(pageId).toLowerCase();

    if (conversationId !== undefined && conversationId !== null && String(conversationId).trim()) {
        const cid = String(conversationId).trim().toLowerCase();
        if (!UUID_REGEX.test(cid)) {
            return { error: { statusCode: 400, message: "conversationId không hợp lệ." } };
        }
        const existing = sessions.get(cid);
        if (!existing) {
            return { error: { statusCode: 404, message: "Phiên hội thoại AI không tồn tại hoặc đã hết hạn." } };
        }
        if (
            existing.accountId !== normAccount ||
            existing.profileId !== normProfile ||
            existing.pageId !== normPage
        ) {
            return { error: { statusCode: 404, message: "Không tìm thấy phiên hội thoại AI cho trang này." } };
        }
        existing.updatedAt = now;
        return { session: existing };
    }

    evictOldestIfNeeded();
    const newId = crypto.randomUUID().toLowerCase();
    const session = {
        id: newId,
        accountId: normAccount,
        profileId: normProfile,
        pageId: normPage,
        createdAt: now,
        updatedAt: now,
        messages: []
    };
    sessions.set(newId, session);
    return { session };
};

const appendConversationTurn = (conversationId, userMessage, assistantMessage) => {
    const session = sessions.get(String(conversationId).toLowerCase());
    if (!session) return;
    const now = Date.now();
    session.updatedAt = now;
    session.messages.push(
        { role: "user", content: String(userMessage).slice(0, 2000), timestamp: now },
        { role: "assistant", content: String(assistantMessage).slice(0, 1000), timestamp: now }
    );
    if (session.messages.length > MAX_MESSAGES_PER_SESSION) {
        session.messages = session.messages.slice(-MAX_MESSAGES_PER_SESSION);
    }
};

const resetAiConversationStore = () => {
    sessions.clear();
};

module.exports = {
    MAX_SESSIONS,
    SESSION_TTL_MS,
    MAX_MESSAGES_PER_SESSION,
    getOrCreateConversation,
    appendConversationTurn,
    resetAiConversationStore
};
