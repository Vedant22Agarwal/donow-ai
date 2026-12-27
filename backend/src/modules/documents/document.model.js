import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    jobId: {
      type: String,
      required: true,
      unique: true,
    },

    filename: {
      type: String,
      required: true,
      trim: true,
    },

    mimeType: {
      type: String,
      enum: ["application/pdf", "image/png", "image/jpeg"],
      required: true,
    },

    fileSize: {
      type: Number,
      required: true,
      min: 1,
    },

    language: {
      type: String,
      default: "en-IN",
    },

    status: {
      type: String,
      default: "submitted",
    },

    outputFormat: {
      type: String,
      default: "md",
    },

    // Original parsed output from Sarvam Document AI
    parsedContent: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Structured information extracted by DoNow AI
    extractedData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Timestamp of successful structured extraction
    extractedAt: {
      type: Date,
      default: null,
    },
    goal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goal",
      default: null,
    },

    processedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

documentSchema.index({ user: 1, createdAt: -1 });

const Document = mongoose.model("Document", documentSchema);

export default Document;
