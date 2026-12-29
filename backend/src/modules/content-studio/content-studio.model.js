
import mongoose from "mongoose";

const dubbingExportSchema = new mongoose.Schema(
  {
    exportId: {
      type: String,
      required: true,
    },
    exportType: {
      type: String,
      required: true,
    },
    targetLanguage: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      default: "pending",
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const dubbingJobSchema = new mongoose.Schema(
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

    jobName: {
      type: String,
      trim: true,
      default: "Untitled Dubbing",
    },

    sourceLanguage: {
      type: String,
      required: true,
    },

    targetLanguages: {
      type: [String],
      required: true,
    },

    status: {
      type: String,
      default: "queued",
    },

    progress: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    exports: {
      type: [dubbingExportSchema],
      default: [],
    },

    errorMessage: {
      type: String,
      default: null,
    },

    lastSyncedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

const DubbingJob = mongoose.model("DubbingJob", dubbingJobSchema);

export default DubbingJob;
