import { dictateAudio } from "./dictate.service.js";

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

    const statusCode =
      error.message.includes("required") ||
      error.message.includes("cannot exceed")
        ? 400
        : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message || "Unable to process audio.",
    });
  }
};
