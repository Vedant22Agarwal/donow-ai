import express from "express";
import { updatePreferences } from "./user.controller.js";
import protect from "../../middleware/auth.middleware.js";

const router = express.Router();

router.patch("/preferences", protect, updatePreferences);

export default router;