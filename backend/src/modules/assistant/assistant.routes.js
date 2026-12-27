
import express from "express";
import protect from "../../middleware/auth.middleware.js";

import {
  sendMessage,
  getConversations,
  getConversationById,
  deleteConversation,
} from "./assistant.controller.js";
import { evaluateDecisionController } from "./prism.controller.js";

const router = express.Router();

router.use(protect);

router.post("/message", sendMessage);
router.get("/conversations", getConversations);
router.get("/conversations/:conversationId", getConversationById);
router.delete("/conversations/:conversationId", deleteConversation);

router.post("/evaluate", evaluateDecisionController);

export default router;
