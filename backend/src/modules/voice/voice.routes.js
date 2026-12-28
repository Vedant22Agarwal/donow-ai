import express from "express";
import multer from "multer";
import protect from "../../middleware/auth.middleware.js";

import {
  transcribeAudioController,
  generateSpeechController,
} from "./voice.controller.js";

import { translateTextController } from "./translation.controller.js";

import {
  dictateAudioController,
  createDictateJobController,
  getDictateJobController,
} from "./dictate.controller.js";

const router = express.Router();

// Configurable upload limit.
const MAX_AUDIO_SIZE =
  Number(process.env.SARVAM_DICTATE_MAX_UPLOAD_BYTES) || 99614720;

// Audio upload configuration.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_AUDIO_SIZE,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "audio/webm",
      "audio/wav",
      "audio/mpeg",
      "audio/mp4",
      "audio/ogg",
      "audio/aac",
      "audio/flac",
      "audio/x-m4a",
    ];

    if (allowedTypes.includes(file.mimetype)) {
      return cb(null, true);
    }

    return cb(new Error("Unsupported audio format"));
  },
});

// All voice routes require authentication.
router.use(protect);

// Saaras speech-to-text.
router.post("/transcribe", upload.single("audio"), transcribeAudioController);

// Dictate synchronous transcription (short recordings).
router.post("/dictate", upload.single("audio"), dictateAudioController);

// Dictate asynchronous transcription (long recordings).
router.post(
  "/dictate/jobs",
  upload.single("audio"),
  createDictateJobController,
);

// Retrieve asynchronous Dictate job status.
router.get("/dictate/jobs/:jobId", getDictateJobController);

// Bulbul text-to-speech.
router.post("/synthesize", generateSpeechController);

// Mayura text translation.
router.post("/translate", translateTextController);

export default router;
