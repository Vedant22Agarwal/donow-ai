
import express from "express";
import multer from "multer";

import protect from "../../middleware/auth.middleware.js";

import {
  uploadDocument,
  getDocumentStatus,
  getDocumentResult,
  extractDocument,
  getDocuments,
  getDocumentById,
  deleteDocument,
  createGoalProposal,
  approveDocumentGoalController
} from "./document.controller.js";

const router = express.Router();

// Supported document formats
const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
];

// Upload configuration
const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      return cb(
        new Error("Only PDF, PNG, JPG and JPEG files are allowed.")
      );
    }

    cb(null, true);
  },
});

router.use(protect);
router.get("/", getDocuments);
router.post("/upload", upload.single("document"), uploadDocument);

router.get("/:documentId", getDocumentById);
router.delete("/:documentId", deleteDocument);
router.post("/:documentId/goal-proposal", createGoalProposal);
router.post("/:documentId/approve-goal", approveDocumentGoalController);


router.get("/:jobId/status", getDocumentStatus);
router.get("/:jobId/result", getDocumentResult);
router.post("/:jobId/extract", extractDocument);

export default router;
