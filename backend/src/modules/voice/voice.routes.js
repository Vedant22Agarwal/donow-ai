import express from "express";
import multer from "multer";
import  protect  from "../../middleware/auth.middleware.js";
import {
  transcribeAudioController,
  generateSpeechController,
} from "./voice.controller.js";

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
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

    cb(new Error("Unsupported audio format"));
  },
});

router.use(protect);

router.post(
  "/transcribe",
  upload.single("audio"),
  transcribeAudioController
);
router.post("/synthesize", generateSpeechController);

export default router;
