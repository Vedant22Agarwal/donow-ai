
import { transcribeAudio } from "./voice.service.js";
import { generateSpeech } from "./voice.tts.service.js";

export const transcribeAudioController = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an audio file.",
      });
    }

    const result = await transcribeAudio(req.file, {
      mode: req.body.mode || "codemix",
      languageCode: req.body.languageCode || undefined,
      keyterms: [],
    });

    return res.status(200).json({
      success: true,
      message: "Audio transcribed successfully.",
      data: {
        transcript: result.transcript,
        languageCode: result.languageCode,
        languageProbability: result.languageProbability,
      },
    });
  } catch (error) {
    console.error("Transcription controller error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Audio transcription failed.",
    });
  }
};



export const generateSpeechController = async (req, res) => {
  try {
    const { text, languageCode, speaker, pace } = req.body;

    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide text to convert into speech.",
      });
    }

    if (text.length > 2500) {
      return res.status(400).json({
        success: false,
        message: "Text cannot exceed 2500 characters.",
      });
    }

    const result = await generateSpeech(text, {
      languageCode,
      speaker,
      pace,
    });

    return res.status(200).json({
      success: true,
      message: "Speech generated successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Generate speech error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Speech generation failed.",
    });
  }
};
