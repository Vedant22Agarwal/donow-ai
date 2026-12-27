
import express from "express";
import protect from "../../middleware/auth.middleware.js";
import { getVoiceAgentUrl } from "./voice-agent.controller.js";

const router = express.Router();

router.use(protect);

router.get(
  "/orgs/:orgId/workspaces/:workspaceId/apps/:appId/url",
  getVoiceAgentUrl
);

export default router;
