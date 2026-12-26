
import mongoose from "mongoose";

import {
  startSession,
  pauseSession,
  resumeSession,
  completeSession,
  getSessionTimerState,
} from "./focus.service.js"

const handleFocusAction = (action, successMessage) => {
  return async (req, res) => {
    try {
      const { planId, sessionId } = req.params;

      // Validate MongoDB IDs before calling the service.
      if (
        !mongoose.isValidObjectId(planId) ||
        !mongoose.isValidObjectId(sessionId)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid plan ID or session ID",
        });
      }

      const result = await action(
        req.user._id,
        planId,
        sessionId,
      );

      return res.status(200).json({
        success: true,
        message: successMessage,
        session: result,
      });
    } catch (error) {
      console.error("Focus session error:", error);

      const clientErrors = [
        "Active plan not found",
        "Scheduled task session not found",
        "Only scheduled sessions can be started",
        "Another focus session is already active",
        "Session is not active",
        "Task not found",
        "Cannot start a completed or cancelled task",
      ];

      const status = clientErrors.includes(error.message) ? 400 : 500;

      return res.status(status).json({
        success: false,
        message: error.message || "Focus session operation failed",
      });
    }
  };
};

export const startFocusSession = handleFocusAction(
  startSession,
  "Focus session started successfully",
);

export const pauseFocusSession = handleFocusAction(
  pauseSession,
  "Focus session paused successfully",
);

export const resumeFocusSession = handleFocusAction(
  resumeSession,
  "Focus session resumed successfully",
);

export const completeFocusSession = handleFocusAction(
  completeSession,
  "Focus session completed successfully",
);

export const getFocusTimerState = async (req, res) => {
  try {
    const { planId, sessionId } = req.params;

    if (
      !mongoose.isValidObjectId(planId) ||
      !mongoose.isValidObjectId(sessionId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID or session ID",
      });
    }

    const result = await getSessionTimerState(
      req.user._id,
      planId,
      sessionId,
    );

    return res.status(200).json({
      success: true,
      message: "Timer state retrieved successfully",
      timer: result,
    });
  } catch (error) {
    console.error("Focus timer error:", error);

    const status = error.message === "Plan not found" ||
      error.message === "Scheduled task session not found"
      ? 404
      : 500;

    return res.status(status).json({
      success: false,
      message: error.message || "Failed to retrieve timer state",
    });
  }
};
