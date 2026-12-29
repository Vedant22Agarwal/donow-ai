
import mongoose from "mongoose";

const clonedVoiceSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    voiceId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    language: {
      type: String,
      required: true,
    },

    referenceText: {
      type: String,
      default: "",
    },

    consentGiven: {
      type: Boolean,
      required: true,
      default: false,
    },

    consentGivenAt: {
      type: Date,
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "deleted", "failed"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

clonedVoiceSchema.index({ user: 1, createdAt: -1 });

const ClonedVoice = mongoose.model("ClonedVoice", clonedVoiceSchema);

export default ClonedVoice;
