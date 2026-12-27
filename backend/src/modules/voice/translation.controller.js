import { translateText } from "./translation.service.js";

export const translateTextController = async (req, res) => {
  try {
    const {
      input,
      sourceLanguage = "auto",
      targetLanguage,
      mode = "formal",
      outputScript,
      speakerGender,
    } = req.body;

    const result = await translateText({
      input,
      sourceLanguage,
      targetLanguage,
      mode,
      outputScript,
      speakerGender,
    });

    return res.status(200).json({
      success: true,
      message: "Translation completed successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Translation error:", error.message);

    const statusCode =
      error.message.includes("required") ||
      error.message.includes("Unsupported") ||
      error.message.includes("maximum of 1000") ||
      error.message.includes("must be Male or Female")
        ? 400
        : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message || "Unable to translate text.",
    });
  }
};
