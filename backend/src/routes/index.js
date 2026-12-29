import express from "express";

import authRoutes from "../modules/auth/auth.routes.js";
import goalRoutes from "../modules/goals/goal.routes.js";
import taskRoutes from "../modules/tasks/task.routes.js";
import plannerRoutes from "../modules/planner/planner.routes.js";
import focusRoutes from "../modules/focus/focus.routes.js";
import voiceRoutes from "../modules/voice/voice.routes.js";
import assistantRoutes from "../modules/assistant/assistant.routes.js";
import documentRoutes from "../modules/documents/document.routes.js";
import voiceAgentRoutes from "../modules/voice-agent/voice-agent.routes.js";
import contentStudioRoutes from "../modules/content-studio/content-studio.routes.js";
import userRoutes from "../modules/users/user.routes.js";

const router = express.Router();

// Authentication routes
router.use("/auth", authRoutes);
router.use("/users", userRoutes);

// Goal management routes
router.use("/goals", goalRoutes);
router.use("/tasks", taskRoutes);
router.use("/planner", plannerRoutes);
router.use("/focus", focusRoutes);


router.use("/voice",voiceRoutes);
router.use("/assistant", assistantRoutes);
router.use("/documents", documentRoutes);

router.use("/voice-agent", voiceAgentRoutes);
router.use("/content-studio", contentStudioRoutes);

export default router;