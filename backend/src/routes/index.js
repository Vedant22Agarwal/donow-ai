import express from "express";

import authRoutes from "../modules/auth/auth.routes.js";
import goalRoutes from "../modules/goals/goal.routes.js";
import taskRoutes from "../modules/tasks/task.routes.js";
import plannerRoutes from "../modules/planner/planner.routes.js";
import focusRoutes from "../modules/focus/focus.routes.js";
import voiceRoutes from "../modules/voice/voice.routes.js";

const router = express.Router();

// Authentication routes
router.use("/auth", authRoutes);

// Goal management routes
router.use("/goals", goalRoutes);
router.use("/tasks", taskRoutes);
router.use("/planner", plannerRoutes);
router.use("/focus", focusRoutes);


router.use("/voice",voiceRoutes);

export default router;