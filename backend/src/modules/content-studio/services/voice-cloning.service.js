const SARVAM_BASE_URL = "https://api.sarvam.ai";

const getApiKey = () => {
  const apiKey = process.env.SARVAM_API_KEY;

  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured");
  }

  return apiKey;
};

const getHeaders = () => ({
  "api-subscription-key": getApiKey(),
});

const parseSarvamResponse = async (response) => {
  const responseText = await response.text();

  let data;

  try {
    data = responseText ? JSON.parse(responseText) : {};
  } catch {
    data = { message: responseText };
  }

  if (!response.ok) {
    const message =
      data?.message ||
      data?.error?.message ||
      data?.detail ||
      `Sarvam API request failed with status ${response.status}`;

    throw new Error(message);
  }

  return data;
};

// 1. Create and save a cloned voice
export const createClonedVoice = async ({
  fileBuffer,
  mimeType,
  fileName,
  name,
  language,
  style,
  gender,
  removeBackgroundNoise = true,
}) => {
  if (!fileBuffer || !Buffer.isBuffer(fileBuffer)) {
    throw new Error("A valid reference audio file is required");
  }

  if (!name?.trim()) {
    throw new Error("Voice name is required");
  }

  if (!language) {
    throw new Error("Reference audio language is required");
  }

  const formData = new FormData();

  const audioBlob = new Blob([fileBuffer], {
    type: mimeType || "audio/wav",
  });

  formData.append("file", audioBlob, fileName || "reference-audio.wav");
  formData.append("name", name.trim());
  formData.append("language", language);
  formData.append("remove_background_noise", String(removeBackgroundNoise));

  if (style) formData.append("style", style);
  if (gender) formData.append("gender", gender);

  const response = await fetch(`${SARVAM_BASE_URL}/voices/create`, {
    method: "POST",
    headers: getHeaders(),
    body: formData,
    signal: AbortSignal.timeout(120000),
  });

  return parseSarvamResponse(response);
};

// 2. Generate speech using a saved cloned voice
export const generateClonedSpeech = async ({
  voiceId,
  text,
  languageCode,
  outputAudioCodec = "mp3",
  speechSampleRate,
  pace,
}) => {
  if (!voiceId) {
    throw new Error("Voice ID is required");
  }

  if (!text?.trim()) {
    throw new Error("Text is required for speech generation");
  }

  if (text.trim().length > 1000) {
    throw new Error("Text cannot exceed 1000 characters");
  }

  const formData = new FormData();

  formData.append("voice_id", voiceId);
  formData.append("text", text.trim());
  formData.append("output_audio_codec", outputAudioCodec);

  if (languageCode) {
    formData.append("language_code", languageCode);
  }

  if (speechSampleRate) {
    formData.append("speech_sample_rate", String(speechSampleRate));
  }

  if (pace !== undefined && pace !== null) {
    formData.append("pace", String(pace));
  }

  const response = await fetch(`${SARVAM_BASE_URL}/voices/clone`, {
    method: "POST",
    headers: getHeaders(),
    body: formData,
    signal: AbortSignal.timeout(120000),
  });

  return parseSarvamResponse(response);
};

// 3. Fetch details of a saved voice
export const getSarvamVoiceDetails = async (voiceId) => {
  if (!voiceId) {
    throw new Error("Voice ID is required");
  }

  const response = await fetch(
    `${SARVAM_BASE_URL}/voices/${encodeURIComponent(voiceId)}`,
    {
      method: "GET",
      headers: getHeaders(),
      signal: AbortSignal.timeout(30000),
    },
  );

  return parseSarvamResponse(response);
};

// 4. Delete a saved cloned voice from Sarvam
export const deleteSarvamVoice = async (voiceId) => {
  if (!voiceId) {
    throw new Error("Voice ID is required");
  }

  const response = await fetch(
    `${SARVAM_BASE_URL}/voices/delete/${encodeURIComponent(voiceId)}`,
    {
      method: "DELETE",
      headers: getHeaders(),
      signal: AbortSignal.timeout(30000),
    },
  );

  return parseSarvamResponse(response);
};
