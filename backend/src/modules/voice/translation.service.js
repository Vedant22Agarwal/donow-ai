const SARVAM_TRANSLATE_URL = "https://api.sarvam.ai/translate";

const TRANSLATE_MODEL = process.env.SARVAM_TRANSLATE_MODEL || "mayura:v1";

const TRANSLATE_TIMEOUT = Number(process.env.SARVAM_TRANSLATE_TIMEOUT) || 30000;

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

const SUPPORTED_MODES = [
  "formal",
  "modern-colloquial",
  "classic-colloquial",
  "code-mixed",
];

const SUPPORTED_SCRIPTS = ["roman", "fully-native", "spoken-form-in-native"];

export const translateText = async ({
  input,
  sourceLanguage = "auto",
  targetLanguage,
  mode = "formal",
  outputScript,
  speakerGender,
}) => {
  // Validate input
  if (!input || typeof input !== "string" || !input.trim()) {
    throw new Error("Translation input is required.");
  }

  const trimmedInput = input.trim();

  if (Array.from(trimmedInput).length > 1000) {
    throw new Error(
      "Mayura supports a maximum of 1000 characters per request.",
    );
  }

  // Validate source language
  if (
    sourceLanguage !== "auto" &&
    !SUPPORTED_LANGUAGES.includes(sourceLanguage)
  ) {
    throw new Error("Unsupported source language.");
  }

  // Validate target language
  if (!SUPPORTED_LANGUAGES.includes(targetLanguage)) {
    throw new Error("Unsupported target language.");
  }

  // Validate translation mode
  if (!SUPPORTED_MODES.includes(mode)) {
    throw new Error("Unsupported translation mode.");
  }

  // Validate output script
  if (
    outputScript !== undefined &&
    outputScript !== null &&
    !SUPPORTED_SCRIPTS.includes(outputScript)
  ) {
    throw new Error("Unsupported output script.");
  }

  // Validate speaker gender
  if (
    speakerGender !== undefined &&
    !["Male", "Female"].includes(speakerGender)
  ) {
    throw new Error("Speaker gender must be Male or Female.");
  }

  // Validate API key
  if (!process.env.SARVAM_API_KEY) {
    throw new Error("SARVAM_API_KEY is not configured.");
  }

  const payload = {
    input: trimmedInput,
    source_language_code: sourceLanguage,
    target_language_code: targetLanguage,
    model: TRANSLATE_MODEL,
    mode,
  };

  if (outputScript) {
    payload.output_script = outputScript;
  }

  if (speakerGender) {
    payload.speaker_gender = speakerGender;
  }

  let response;

  try {
    response = await fetch(SARVAM_TRANSLATE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": process.env.SARVAM_API_KEY,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TRANSLATE_TIMEOUT),
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new Error("Sarvam translation request timed out.");
    }

    throw new Error(`Unable to connect to Sarvam: ${error.message}`);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error?.message ||
        `Sarvam translation failed with status ${response.status}.`,
    );
  }

  if (!data.translated_text) {
    throw new Error("Sarvam returned an empty translation.");
  }

  return {
    translatedText: data.translated_text,
    sourceLanguage: data.source_language_code || sourceLanguage,
    targetLanguage,
    model: TRANSLATE_MODEL,
    requestId: data.request_id || null,
  };
};
