
import mongoose from "mongoose";
import AssistantConversation from "./assistant.model.js";
import { generateAssistantResponse } from "./assistant.service.js";

const MAX_MESSAGE_LENGTH = 5000;

export const sendMessage = async (req, res) => {
  try {
    const { conversationId, message, language } = req.body;

    if (
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a message.",
      });
    }

    if (message.trim().length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({
        success: false,
        message: `Message cannot exceed ${MAX_MESSAGE_LENGTH} characters.`,
      });
    }

    if (
      conversationId &&
      !mongoose.Types.ObjectId.isValid(conversationId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID.",
      });
    }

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
        title: message.trim().slice(0, 60),
        messages: [],
      });
    }

    const history = conversation.messages.map((item) => ({
      role: item.role,
      content: item.content,
    }));

    const userMessage = {
      role: "user",
      content: message.trim(),
    };

    const aiResponse = await generateAssistantResponse({
      messages: [...history, userMessage],
      language: language || "auto",
    });

    conversation.messages.push({
      role: "user",
      content: message.trim(),
      inputType: "text",
      language: language || "en-IN",
    });

    conversation.messages.push({
      role: "assistant",
      content: aiResponse.content,
      language: language || "en-IN",
    });

    conversation.lastMessageAt = new Date();

    await conversation.save();

    return res.status(200).json({
      success: true,
      message: "Assistant response generated successfully.",
      data: {
        conversationId: conversation._id,
        title: conversation.title,
        reply: aiResponse.content,
        model: aiResponse.model,
      },
    });
  } catch (error) {
    console.error("Assistant send message error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to generate assistant response.",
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
