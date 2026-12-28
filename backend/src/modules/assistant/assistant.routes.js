import express from "express";
import protect from "../../middleware/auth.middleware.js";

import {
  sendMessage,
  getConversations,
  getConversationById,
  deleteConversation,
  updateAssistantMessageContent,
} from "./assistant.controller.js";

import { evaluateDecisionController } from "./prism.controller.js";

import { runDecisionOrchestration } from "./decision-orchestrator.controller.js";

const router = express.Router();

router.use(protect);

router.post("/message", sendMessage);

router.post("/test-decision", runDecisionOrchestration);

router.get("/conversations", getConversations);
router.get("/conversations/:conversationId", getConversationById);
router.delete("/conversations/:conversationId", deleteConversation);

router.patch(
  "/conversations/:conversationId/messages/:messageId",
  updateAssistantMessageContent,
);

router.post("/evaluate", evaluateDecisionController);

export default router;
