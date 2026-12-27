
const SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text";

export const transcribeAudio = async (
  audioFile,
  options = {}
) => {
  const apiKey = process.env.SARVAM_API_KEY;

  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured");
  }

  if (!audioFile?.buffer || !audioFile?.originalname) {
    throw new Error("Audio file is required");
  }

  const formData = new FormData();

  const audioBlob = new Blob(
    [audioFile.buffer],
    { type: audioFile.mimetype || "application/octet-stream" }
  );

  formData.append(
    "file",
    audioBlob,
    audioFile.originalname
  );

  formData.append("model", "saaras:v4");
  formData.append("mode", options.mode || "codemix");

  // Omit language_code to allow automatic detection.
  if (options.languageCode) {
    formData.append("language_code", options.languageCode);
  }

  if (options.keyterms?.length) {
    formData.append(
      "keyterms",
      JSON.stringify(options.keyterms.slice(0, 50))
    );
  }

  const response = await fetch(SARVAM_STT_URL, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
    },
    body: formData,
    signal: AbortSignal.timeout(60000),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Sarvam Saaras error:", {
      status: response.status,
      details: data,
    });

    throw new Error(
      data.error?.message ||
      `Speech transcription failed (${response.status})`
    );
  }

  if (!data.transcript?.trim()) {
    throw new Error("No speech could be recognized");
  }

  return {
    transcript: data.transcript,
    languageCode: data.language_code,
    languageProbability: data.language_probability,
    requestId: data.request_id,
  };
};
