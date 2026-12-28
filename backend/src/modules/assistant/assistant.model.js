
import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant", "system"],
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
    },

    inputType: {
      type: String,
      enum: ["text", "voice"],
      default: "text",
    },

    language: {
      type: String,
      default: "en-IN",
    },

    // Identifies the kind of assistant response.
    responseType: {
      type: String,
      enum: ["conversation", "decision"],
      default: undefined,
    },

    // Stores the complete structured decision result.
    decision: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const assistantConversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      default: "New conversation",
      trim: true,
      maxlength: 120,
    },

    messages: {
      type: [messageSchema],
      default: [],
    },

    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

assistantConversationSchema.index({
  user: 1,
  lastMessageAt: -1,
});

const AssistantConversation = mongoose.model(
  "AssistantConversation",
  assistantConversationSchema
);

export default AssistantConversation;
