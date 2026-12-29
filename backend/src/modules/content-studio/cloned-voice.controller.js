
import ClonedVoice from "./cloned-voice.model.js";

import {
  createClonedVoice,
  generateClonedSpeech,
  deleteSarvamVoice,
} from "./services/voice-cloning.service.js";

// Create a cloned voice
export const createVoice = async (req, res) => {
  let createdVoiceId = null;

  try {
    const {
      name,
      language,
      style,
      gender,
      consentGiven,
    } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a reference audio file",
      });
    }

    if (consentGiven !== "true" && consentGiven !== true) {
      return res.status(400).json({
        success: false,
        message: "Explicit voice-cloning consent is required",
      });
    }

    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Voice name is required",
      });
    }

    if (!language) {
      return res.status(400).json({
        success: false,
        message: "Reference audio language is required",
      });
    }

    const result = await createClonedVoice({
      fileBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
      fileName: req.file.originalname,
      name,
      language,
      style,
      gender,
      removeBackgroundNoise: true,
    });

    const voiceData = result?.data || result;
    createdVoiceId = voiceData?.voice_id;

    if (!createdVoiceId) {
      throw new Error("Sarvam did not return a voice ID");
    }

    const savedVoice = await ClonedVoice.create({
      user: req.user._id,
      voiceId: createdVoiceId,
      name: name.trim(),
      language,
      referenceText: voiceData.reference_text || "",
      consentGiven: true,
      consentGivenAt: new Date(),
      status: "active",
    });

    return res.status(201).json({
      success: true,
      message: "Voice cloned successfully",
      voice: savedVoice,
    });
  } catch (error) {
    // If Sarvam created the voice but MongoDB saving failed,
    // attempt to remove the orphaned Sarvam voice.
    if (createdVoiceId) {
      try {
        await deleteSarvamVoice(createdVoiceId);
      } catch (cleanupError) {
        console.error(
          "Failed to clean up orphaned Sarvam voice:",
          cleanupError.message
        );
      }
    }

    console.error("Create voice error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create cloned voice",
    });
  }
};

// Get only the authenticated user's voices
export const getMyVoices = async (req, res) => {
  try {
    const voices = await ClonedVoice.find({
      user: req.user._id,
      status: "active",
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: voices.length,
      voices,
    });
  } catch (error) {
    console.error("Get voices error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch cloned voices",
    });
  }
};

// Generate speech using a voice owned by the authenticated user
export const generateSpeech = async (req, res) => {
  try {
    const { voiceId } = req.params;
    const {
      text,
      languageCode,
      outputAudioCodec,
      pace,
    } = req.body;

    if (!text?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Text is required",
      });
    }

    if (text.trim().length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Text cannot exceed 1000 characters",
      });
    }

    const voice = await ClonedVoice.findOne({
      voiceId,
      user: req.user._id,
      status: "active",
    });

    if (!voice) {
      return res.status(404).json({
        success: false,
        message: "Voice not found or you do not have access to it",
      });
    }

    const result = await generateClonedSpeech({
      voiceId: voice.voiceId,
      text,
      languageCode,
      outputAudioCodec: outputAudioCodec || "mp3",
      pace,
    });

    const audioBase64 = result?.audio_b64 || result?.audio;

    if (!audioBase64) {
      throw new Error("Sarvam did not return generated audio");
    }

    const audioBuffer = Buffer.from(audioBase64, "base64");

    const mimeTypes = {
      mp3: "audio/mpeg",
      wav: "audio/wav",
      flac: "audio/flac",
      opus: "audio/opus",
      aac: "audio/aac",
    };

    const codec = outputAudioCodec || "mp3";

    res.set({
      "Content-Type": mimeTypes[codec] || "application/octet-stream",
      "Content-Length": audioBuffer.length,
      "Content-Disposition": `inline; filename="cloned-speech.${codec}"`,
      "X-Sarvam-Request-Id": result.request_id || "",
    });

    return res.status(200).send(audioBuffer);
  } catch (error) {
    console.error("Generate speech error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to generate speech",
    });
  }
};

// Delete a cloned voice
export const deleteVoice = async (req, res) => {
  try {
    const { voiceId } = req.params;

    const voice = await ClonedVoice.findOne({
      voiceId,
      user: req.user._id,
      status: "active",
    });

    if (!voice) {
      return res.status(404).json({
        success: false,
        message: "Voice not found or you do not have access to it",
      });
    }

    await deleteSarvamVoice(voice.voiceId);
    await ClonedVoice.deleteOne({ _id: voice._id });

    return res.status(200).json({
      success: true,
      message: "Cloned voice deleted successfully",
    });
  } catch (error) {
    console.error("Delete voice error:", error.message);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete cloned voice",
    });
  }
};

