import sarvamDocAI from "../../config/sarvam-docai.client.js";

const SUPPORTED_LANGUAGES = [
  "en-IN",
  "hi-IN",
  "bn-IN",
  "gu-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "od-IN",
  "pa-IN",
  "ta-IN",
  "te-IN",
];

const ALLOWED_MIME_TYPES = ["application/pdf", "image/png", "image/jpeg"];

const TERMINAL_STATUSES = [
  "completed",
  "partially_completed",
  "failed",
  "rejected",
];

// Submit a document for parsing
export const submitDocumentForParsing = async ({
  file,
  language = "en-IN",
}) => {
  if (!file?.buffer || !file.originalname) {
    throw new Error("A valid document file is required.");
  }

  if (!SUPPORTED_LANGUAGES.includes(language)) {
    throw new Error("Unsupported document language.");
  }

  if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    throw new Error("Only PDF, PNG, JPG and JPEG files are supported.");
  }

  try {
    // 1. Create a presigned upload URL
    const upload = await sarvamDocAI.docAi.createUploadUrl({
      content_type: file.mimetype,
    });

    if (!upload?.upload_id || !upload?.url || !upload?.method) {
      throw new Error("Sarvam did not return valid upload details.");
    }

    // 2. Upload the document
    const uploadResponse = await fetch(upload.url, {
      method: upload.method,
      headers: upload.headers || {},
      body: file.buffer,
    });

    if (!uploadResponse.ok) {
      throw new Error(`Document upload failed (${uploadResponse.status}).`);
    }

    // 3. Start document parsing
    const job = await sarvamDocAI.docAi.parse({
      upload_ids: [upload.upload_id],
      language,
      output_format: "md",
    });

    if (!job?.job_id) {
      throw new Error("Sarvam did not return a document job ID.");
    }

    return {
      jobId: job.job_id,
      status: job.status,
      filename: file.originalname,
      mimeType: file.mimetype,
    };
  } catch (error) {
    console.error("Document parsing submission failed:", error);

    throw new Error(
      error.message || "Unable to submit document for processing.",
    );
  }
};

// Check document processing status
export const getDocumentJobStatus = async (jobId) => {
  if (!jobId || typeof jobId !== "string") {
    throw new Error("A valid document job ID is required.");
  }

  try {
    const result = await sarvamDocAI.docAi.getStatus(jobId);

    return {
      jobId: result.job_id,
      status: result.status,
      usage: result.usage,
      completed: TERMINAL_STATUSES.includes(result.status),
    };
  } catch (error) {
    console.error("Document job status failed:", error);

    throw new Error(
      error.message || "Unable to retrieve document processing status.",
    );
  }
};

// Retrieve parsed document results
export const getParsedDocument = async (jobId) => {
  if (!jobId || typeof jobId !== "string") {
    throw new Error("A valid document job ID is required.");
  }

  try {
    const result = await sarvamDocAI.docAi.getResults(jobId);

    return result;
  } catch (error) {
    console.error("Document result retrieval failed:", error);

    throw new Error(error.message || "Unable to retrieve parsed document.");
  }
};
