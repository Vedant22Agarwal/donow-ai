import express from "express";
import multer from "multer";

import {
  createDubbing,
  getDubbingStatus,
  getDubbingExports,
  getMyDubbingJobs,
  deleteDubbingJob,
} from "./content-studio.controller.js";

import {
  createVoice,
  getMyVoices,
  generateSpeech,
  deleteVoice,
  
} from "./cloned-voice.controller.js";

import protect from "../../middleware/auth.middleware.js";

const router = express.Router();

// Dubbing upload configuration
const dubbingUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
});

// Voice reference audio upload configuration
const voiceUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024,
  },
});

// All Content Studio routes require authentication
router.use(protect);

// -------------------- DUBBING --------------------

router.post("/dubbing", dubbingUpload.single("media"), createDubbing);

router.get("/dubbing", getMyDubbingJobs);
router.get("/dubbing/:jobId/status", getDubbingStatus);
router.get("/dubbing/:jobId/exports", getDubbingExports);
router.delete("/dubbing/:jobId", deleteDubbingJob);

// -------------------- VOICE CLONING --------------------

// Create a cloned voice
router.post("/voices", voiceUpload.single("referenceAudio"), createVoice);

// Get authenticated user's cloned voices
router.get("/voices", getMyVoices);

// Generate speech using a saved cloned voice
router.post("/voices/:voiceId/generate", generateSpeech);

// Delete a cloned voice
router.delete("/voices/:voiceId", deleteVoice);

export default router;
