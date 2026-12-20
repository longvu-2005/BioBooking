import api from "../../../services/api";

export const generateWebsiteWithAi = async (
    { pageType, prompt, templateId = null, designPreferences = null },
    signal
) => {
    const body = { pageType, prompt };
    if (templateId) body.templateId = templateId;
    if (designPreferences) body.designPreferences = designPreferences;
    const response = await api.post("/website/ai/generate", body, { signal });
    return response.data;
};

export const chatEditWebsiteWithAi = async (
    { pageId, message, conversationId = null, expectedDraftVersion = null },
    signal
) => {
    const body = { pageId, message };
    if (conversationId) body.conversationId = conversationId;
    if (expectedDraftVersion !== null && expectedDraftVersion !== undefined) {
        body.expectedDraftVersion = expectedDraftVersion;
    }
    const response = await api.post("/website/ai/chat", body, { signal });
    return response.data;
};
