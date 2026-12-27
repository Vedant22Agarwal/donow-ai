const SARVAM_DICTATE_URL = "https://api.sarvam.ai/v2/dictate";

const DICTATE_MODEL = process.env.SARVAM_DICTATE_MODEL || "dictate-v1";

const DICTATE_TIMEOUT = Number(process.env.SARVAM_DICTATE_TIMEOUT) || 60000;

export const dictateAudio = async ({
  audioBuffer,
  mimeType,
  fileName = "audio.webm",
  languageCode,
}) => {
  if (!audioBuffer || !Buffer.isBuffer(audioBuffer)) {
    throw new Error("Valid audio file is required.");
  }

  if (!process.env.SARVAM_API_KEY) {
    throw new Error("SARVAM_API_KEY is not configured.");
  }

  if (audioBuffer.length > 10 * 1024 * 1024) {
    throw new Error("Audio file cannot exceed 10 MB.");
  }

  const formData = new FormData();

  const audioBlob = new Blob([audioBuffer], {
    type: mimeType || "audio/webm",
  });

  formData.append("file", audioBlob, fileName);
  formData.append("model", DICTATE_MODEL);

  if (languageCode) {
    formData.append("language_code", languageCode);
  }

  let response;

  try {
    response = await fetch(SARVAM_DICTATE_URL, {
      method: "POST",
      headers: {
        "api-subscription-key": process.env.SARVAM_API_KEY,
      },
      body: formData,
      signal: AbortSignal.timeout(DICTATE_TIMEOUT),
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw new Error("Sarvam Dictate request timed out.");
    }

    throw new Error(`Unable to connect to Sarvam: ${error.message}`);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error?.message ||
        `Sarvam Dictate failed with status ${response.status}.`,
    );
  }

  if (!data.text && !data.transcript) {
    throw new Error("Sarvam returned an empty dictation response.");
  }

  return {
    text: data.text || data.transcript,
    transcript: data.transcript || null,
    degraded: data.degraded ?? false,
    corrections: data.corrections ?? [],
    usage: data.usage ?? null,
    model: DICTATE_MODEL,
  };
};
