
const SARVAM_TTS_URL = "https://api.sarvam.ai/text-to-speech";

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

// Default speakers for the initial integration.
// We can expand these using the official v4 voice catalogue.
const DEFAULT_SPEAKERS = {
  "en-IN": "simran_en_customer",
  "hi-IN": "simran_hi_customer",
};

export const generateSpeech = async (text, options = {}) => {
  const apiKey = process.env.SARVAM_API_KEY;

  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured");
  }

  if (typeof text !== "string" || !text.trim()) {
    throw new Error("Text is required for speech generation");
  }

  if (text.length > 2500) {
    throw new Error("Text cannot exceed 2500 characters");
  }

  const languageCode = options.languageCode || "en-IN";

  if (!SUPPORTED_LANGUAGES.includes(languageCode)) {
    throw new Error("Unsupported TTS language");
  }

  const speaker =
    options.speaker ||
    DEFAULT_SPEAKERS[languageCode] ||
    "shubh_enhi_ads";

  const requestBody = {
    model: process.env.SARVAM_TTS_MODEL || "bulbul:v4-flash",
    text: text.trim(),
    language_code: languageCode,
    speaker,
    output_audio_codec: "wav",
    pace: options.pace ?? 1.0,
  };

  const response = await fetch(SARVAM_TTS_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": apiKey,
    },
    body: JSON.stringify(requestBody),
    signal: AbortSignal.timeout(60000),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Sarvam TTS error:", {
      status: response.status,
      details: data,
    });

    throw new Error(
      `Sarvam speech generation failed (${response.status})`
    );
  }

  const audio = data.audios?.[0];

  if (!audio) {
    throw new Error("Sarvam returned empty audio");
  }

  return {
    audio,
    format: "wav",
    languageCode,
    speaker,
    requestId: data.request_id,
  };
};
