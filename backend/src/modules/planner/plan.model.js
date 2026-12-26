import mongoose from "mongoose";

const proposedTaskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    priority: {
      type: String,
      enum: ["urgent", "high", "medium", "low"],
      required: true,
    },

    estimatedDuration: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: true },
);

const scheduleItemSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["task", "break"],
      required: true,
    },

    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
      default: null,
    },

    title: {
      type: String,
      trim: true,
    },

    scheduledAt: {
      type: Date,
      required: true,
    },

    scheduledEndAt: {
      type: Date,
      required: true,
    },

    duration: {
      type: Number,
      required: true,
      min: 1,
    },

    priority: {
      type: String,
      enum: ["urgent", "high", "medium", "low"],
    },

    status: {
      type: String,
      enum: ["scheduled", "active", "completed", "cancelled"],
      default: "scheduled",
    },

    startedAt: {
      type: Date,
      default: null,
    },

    actualStartedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },

    // Accumulated actual time for this session.
    actualDuration: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { _id: true },
);

const planSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    goal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Goal",
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    durationDays: {
      type: Number,
      required: true,
      min: 1,
    },

    dailyAvailableMinutes: {
      type: Number,
      required: true,
      min: 1,
    },

    workingDays: {
      type: [Number],
      required: true,
      validate: {
        validator: (days) =>
          days.length > 0 &&
          days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6),
        message: "Working days must contain valid weekdays (0-6)",
      },
    },

    timezone: {
      type: String,
      default: "Asia/Kolkata",
    },

    additionalContext: {
      type: String,
      default: "",
      trim: true,
    },

    proposedTasks: {
      type: [proposedTaskSchema],
      default: [],
    },

    tasks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Task",
      },
    ],

    schedule: {
      type: [scheduleItemSchema],
      default: [],
    },

    totalProductiveMinutes: {
      type: Number,
      required: true,
      min: 0,
    },

    totalBreakMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: ["draft", "approved", "active", "completed", "paused", "cancelled"],
      default: "draft",
    },

    startedAt: {
      type: Date,
      default: null,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const Plan = mongoose.model("Plan", planSchema);

export default Plan;
