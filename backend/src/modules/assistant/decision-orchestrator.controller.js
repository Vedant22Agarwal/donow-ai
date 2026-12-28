import { orchestrateDecision } from "./decision-orchestrator.service.js";

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const sendError = (res, status, message, code = null, requestId = null) =>
  res.status(status).json({
    success: false,
    message,
    code,
    requestId,
  });

export const runDecisionOrchestration = async (req, res) => {
  try {
    if (!req.user?._id) {
      return sendError(res, 401, "Authentication is required.", "UNAUTHORIZED");
    }

    const {
      messages,
      language = "auto",
      additionalContext = {},
    } = req.body ?? {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return sendError(
        res,
        400,
        "Conversation messages are required.",
        "INVALID_MESSAGES",
      );
    }

    if (!messages.every(isPlainObject)) {
      return sendError(
        res,
        400,
        "Each message must be an object.",
        "INVALID_MESSAGES",
      );
    }

    if (typeof language !== "string") {
      return sendError(
        res,
        400,
        "Language must be a string.",
        "INVALID_LANGUAGE",
      );
    }

    if (!isPlainObject(additionalContext)) {
      return sendError(
        res,
        400,
        "Additional context must be an object.",
        "INVALID_CONTEXT",
      );
    }

    const result = await orchestrateDecision({
      userId: req.user._id,
      messages,
      language,
      additionalContext,
    });

    return res.status(200).json({
      success: true,
      message: "Decision orchestration completed successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Decision orchestration failed:", error);

    const status =
      Number.isInteger(error.statusCode) &&
      error.statusCode >= 400 &&
      error.statusCode < 600
        ? error.statusCode
        : 500;

    return sendError(
      res,
      status,
      error.message || "Decision orchestration failed.",
      error.code ?? null,
      error.requestId ?? null,
    );
  }
};
