import mongoose from "mongoose";
import AssistantConversation from "./assistant.model.js";
import { generateAssistantResponse } from "./assistant.service.js";

import { orchestrateDecision } from "./decision-orchestrator.service.js";
import { composeDecisionResponse } from "./decision-response.service.js";

const MAX_MESSAGE_LENGTH = 5000;

export const sendMessage = async (req, res) => {
  try {
    const {
      conversationId,
      message,
      originalMessage,
      language,
      additionalContext = {},
      inputType = "text",
    } = req.body;

    // 1. Validate user message.
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a message.",
      });
    }

    const savedMessage =
      typeof originalMessage === "string" && originalMessage.trim()
        ? originalMessage.trim()
        : message.trim();

    if (
      message.trim().length > MAX_MESSAGE_LENGTH ||
      savedMessage.length > MAX_MESSAGE_LENGTH
    ) {
      return res.status(400).json({
        success: false,
        message: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    if (conversationId && !mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    if (!["text", "voice"].includes(inputType)) {
      return res.status(400).json({
        success: false,
        message: "Input type must be text or voice.",
      });
    }

    if (
      typeof additionalContext !== "object" ||
      additionalContext === null ||
      Array.isArray(additionalContext)
    ) {
      return res.status(400).json({
        success: false,
        message: "Additional context must be an object.",
      });
    }

    const responseLanguage =
      typeof language === "string" && language.trim()
        ? language.trim()
        : "auto";

    // 2. Find or create conversation.
    let conversation;

    if (conversationId) {
      conversation = await AssistantConversation.findOne({
        _id: conversationId,
        user: req.user._id,
      });

      if (!conversation) {
        return res.status(404).json({
          success: false,
          message: "Conversation not found.",
        });
      }
    } else {
      conversation = await AssistantConversation.create({
        user: req.user._id,
        title: savedMessage.slice(0, 60),
        messages: [],
      });
    }

    // 3. Build conversation history.
    const history = conversation.messages.map((item) => ({
      role: item.role,
      content: item.content,
    }));

    const currentUserMessage = {
      role: "user",
      content: message.trim(),
    };

    const messages = [...history, currentUserMessage];

    // 4. Detect intent and run decision orchestration.
    const decisionResult = await orchestrateDecision({
      userId: req.user._id,
      messages,
      language: responseLanguage,
      additionalContext,
    });

    let assistantContent;
    let responseType;

    // 5. Route based on detected intent.
    if (decisionResult.status === "conversation") {
      // Ordinary conversation: use Sarvam 105B.
      const aiResponse = await generateAssistantResponse({
        messages,
        language: responseLanguage,
      });

      assistantContent = aiResponse?.content?.trim();

      if (!assistantContent) {
        throw new Error("The Assistant returned an empty response.");
      }

      responseType = "conversation";
    } else {
      // Decision: use the structured Prism result.
      assistantContent = composeDecisionResponse(decisionResult);

      if (!assistantContent?.trim()) {
        throw new Error("Unable to compose the decision response.");
      }

      responseType = "decision";
    }

    // 6. Save user and assistant messages.
    conversation.messages.push({
      role: "user",
      content: savedMessage,
      inputType,
      language: responseLanguage,
    });

    conversation.messages.push({
      role: "assistant",
      content: assistantContent,
      language: responseLanguage,
      responseType,
      decision: responseType === "decision" ? decisionResult : null,
    });

    conversation.lastMessageAt = new Date();

    await conversation.save();

    // 7. Get saved messages.
    const savedUserMessage =
      conversation.messages[conversation.messages.length - 2];

    const savedAssistantMessage =
      conversation.messages[conversation.messages.length - 1];

    // 8. Return response.
    return res.status(200).json({
      success: true,
      message: "Assistant response generated successfully.",
      data: {
        conversationId: conversation._id,
        title: conversation.title,

        responseType,

        userMessageId: savedUserMessage._id,
        assistantMessageId: savedAssistantMessage._id,

        userMessage: savedUserMessage,
        assistantMessage: savedAssistantMessage,

        reply: assistantContent,

        decision: responseType === "decision" ? decisionResult : null,
      },
    });
  } catch (error) {
    console.error("Assistant send message error:", error);

    const status =
      Number.isInteger(error.statusCode) &&
      error.statusCode >= 400 &&
      error.statusCode < 600
        ? error.statusCode
        : 500;

    return res.status(status).json({
      success: false,
      message: error.message || "Unable to generate assistant response.",
      code: error.code ?? null,
    });
  }
};

export const updateAssistantMessageContent = async (req, res) => {
  try {
    const { conversationId, messageId } = req.params;
    const { content, language } = req.body;

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message content is required.",
      });
    }

    if (content.trim().length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    if (typeof language !== "string" || !language.trim()) {
      return res.status(400).json({
        success: false,
        message: "Message language is required.",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(conversationId) ||
      !mongoose.Types.ObjectId.isValid(messageId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation or message ID.",
      });
    }

    const conversation = await AssistantConversation.findOne({
      _id: conversationId,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    const assistantMessage = conversation.messages.id(messageId);

    if (!assistantMessage || assistantMessage.role !== "assistant") {
      return res.status(404).json({
        success: false,
        message: "Assistant message not found.",
      });
    }

    assistantMessage.content = content.trim();
    assistantMessage.language = language.trim();

    await conversation.save();

    return res.status(200).json({
      success: true,
      message: "Assistant message updated successfully.",
      data: {
        messageId: assistantMessage._id,
        content: assistantMessage.content,
        language: assistantMessage.language,
      },
    });
  } catch (error) {
    console.error("Update assistant message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update assistant message.",
    });
  }
};

export const getConversations = async (req, res) => {
  try {
    const conversations = await AssistantConversation.find({
      user: req.user._id,
    })
      .select("title lastMessageAt createdAt updatedAt")
      .sort({ lastMessageAt: -1 });

    return res.status(200).json({
      success: true,
      data: conversations,
    });
  } catch (error) {
    console.error("Get conversations error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch conversations.",
    });
  }
};

export const getConversationById = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = await AssistantConversation.findOne({
      _id: conversationId,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: conversation,
    });
  } catch (error) {
    console.error("Get conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch conversation.",
    });
  }
};

export const deleteConversation = async (req, res) => {
  try {
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

    const conversation = await AssistantConversation.findOneAndDelete({
      _id: conversationId,
      user: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Conversation deleted successfully.",
    });
  } catch (error) {
    console.error("Delete conversation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete conversation.",
    });
  }
};
