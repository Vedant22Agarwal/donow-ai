import express from "express";

import {
  startFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  completeFocusSession,
  getFocusTimerState,
} from "./focus.controller.js";

import protect from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(protect);

router.post("/:planId/:sessionId/start", startFocusSession);
router.post("/:planId/:sessionId/pause", pauseFocusSession);
router.post("/:planId/:sessionId/resume", resumeFocusSession);
router.post("/:planId/:sessionId/complete", completeFocusSession);

// Get live focus timer state
router.get("/:planId/:sessionId/timer", getFocusTimerState);

export default router;
