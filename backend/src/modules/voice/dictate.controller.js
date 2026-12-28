import {
  dictateAudio,
  createDictateJob,
  getDictateJob,
} from "./dictate.service.js";

const getErrorStatusCode = (error) => {
  const message = error.message?.toLowerCase() || "";

  if (
    message.includes("required") ||
    message.includes("cannot exceed") ||
    message.includes("exceeds the supported upload size") ||
    message.includes("valid dictate job id")
  ) {
    return 400;
  }

  if (message.includes("not configured")) {
    return 500;
  }

  return 500;
};

// Synchronous Dictate endpoint for short recordings.
export const dictateAudioController = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Audio file is required.",
      });
    }

    const { languageCode } = req.body;

    const result = await dictateAudio({
      audioBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      fileName: req.file.originalname,
      languageCode,
    });

    return res.status(200).json({
      success: true,
      message: "Audio dictation completed successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Dictate error:", error.message);

    return res.status(getErrorStatusCode(error)).json({
      success: false,
      message: error.message || "Unable to process audio.",
    });
  }
};

// Create an asynchronous Dictate job for long recordings.
export const createDictateJobController = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Audio file is required.",
      });
    }

    const { languageCode } = req.body;

    const result = await createDictateJob({
      audioBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      fileName: req.file.originalname,
      languageCode,
    });

    return res.status(202).json({
      success: true,
      message: "Dictate job accepted successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Dictate job creation error:", error.message);

    return res.status(getErrorStatusCode(error)).json({
      success: false,
      message: error.message || "Unable to create Dictate job.",
    });
  }
};

// Retrieve asynchronous Dictate job status.
export const getDictateJobController = async (req, res) => {
  try {
    const { jobId } = req.params;

    const result = await getDictateJob(jobId);

    const isCompleted = result.jobState === "Completed";
    const isFailed = result.jobState === "Failed";

    return res.status(200).json({
      success: !isFailed,
      message: isCompleted
        ? "Audio dictation completed successfully."
        : isFailed
          ? result.error?.message || "Dictate job failed."
          : "Dictate job is still processing.",
      data: result,
    });
  } catch (error) {
    console.error("Dictate job status error:", error.message);

    return res.status(getErrorStatusCode(error)).json({
      success: false,
      message: error.message || "Unable to retrieve Dictate job.",
    });
  }
};
