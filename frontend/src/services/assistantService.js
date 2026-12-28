
import api from "./api";

export const sendAssistantMessage = async ({
  conversationId,
  message,
  originalMessage,
  language = "auto",
}) => {
  const response = await api.post("/assistant/message", {
    ...(conversationId && { conversationId }),
    message,
    ...(originalMessage && { originalMessage }),
    language,
  });

  return response.data.data;
};

export const updateAssistantMessageContent = async ({
  conversationId,
  messageId,
  content,
  language,
}) => {
  const response = await api.patch(
    `/assistant/conversations/${conversationId}/messages/${messageId}`,
    {
      content,
      language,
    },
  );

  return response.data.data;
};

export const getAssistantConversations = async () => {
  const response = await api.get("/assistant/conversations");
  return response.data.data;
};

export const getAssistantConversation = async (conversationId) => {
  const response = await api.get(`/assistant/conversations/${conversationId}`);
  return response.data.data;
};

export const deleteAssistantConversation = async (conversationId) => {
  const response = await api.delete(
    `/assistant/conversations/${conversationId}`,
  );

  return response.data;
};

// Sarvam Prism: structured decision evaluation.
export const evaluateDecision = async ({ state, questions }) => {
  const response = await api.post("/assistant/evaluate", {
    state,
    questions,
  });

  return response.data.data;
};
