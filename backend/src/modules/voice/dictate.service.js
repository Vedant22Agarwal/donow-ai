import FormData from "form-data";

const SARVAM_DICTATE_URL = "https://api.sarvam.ai/v2/dictate";
const SARVAM_DICTATE_JOBS_URL = "https://api.sarvam.ai/v2/dictate/jobs";

const DICTATE_MODEL = process.env.SARVAM_DICTATE_MODEL || "dictate-v1";

const DICTATE_TIMEOUT = Number(process.env.SARVAM_DICTATE_TIMEOUT) || 60000;

const DICTATE_JOB_TIMEOUT =
  Number(process.env.SARVAM_DICTATE_JOB_TIMEOUT) || 600000;

const MAX_DICTATE_UPLOAD_SIZE =
  Number(process.env.SARVAM_DICTATE_MAX_UPLOAD_BYTES) || 99614720;

const MAX_SYNC_UPLOAD_SIZE = 10 * 1024 * 1024;

const getApiKey = () => {
  const apiKey = process.env.SARVAM_API_KEY;

  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured.");
  }

  return apiKey;
};

const validateAudio = (audioBuffer) => {
  if (!audioBuffer || !Buffer.isBuffer(audioBuffer)) {
    throw new Error("Valid audio file is required.");
  }
};

const parseResponse = async (response) => {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(
      data.message ||
        data.error?.message ||
        `Sarvam Dictate failed with status ${response.status}.`,
    );
  }

  return data;
};

const handleRequestError = (error, timeoutMessage, fallbackMessage) => {
  if (error.name === "TimeoutError" || error.name === "AbortError") {
    throw new Error(timeoutMessage);
  }

  throw new Error(`${fallbackMessage}: ${error.message}`);
};

// Synchronous Dictate API for recordings up to 30 seconds.
export const dictateAudio = async ({
  audioBuffer,
  mimeType,
  fileName = "audio.webm",
  languageCode,
}) => {
  validateAudio(audioBuffer);

  if (audioBuffer.length > MAX_SYNC_UPLOAD_SIZE) {
    throw new Error("Audio file cannot exceed 10 MB.");
  }

  const formData = new globalThis.FormData();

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
        "api-subscription-key": getApiKey(),
      },
      body: formData,
      signal: AbortSignal.timeout(DICTATE_TIMEOUT),
    });
  } catch (error) {
    handleRequestError(
      error,
      "Sarvam Dictate request timed out.",
      "Unable to connect to Sarvam",
    );
  }

  const data = await parseResponse(response);

  if (!data.text && !data.transcript) {
    throw new Error("Sarvam returned an empty dictation response.");
  }

  return {
    text: data.text || data.transcript,
    transcript: data.transcript || null,
    degraded: data.degraded ?? false,
    corrections: data.corrections ?? [],
    usage: data.usage ?? null,
    model: data.model || DICTATE_MODEL,
  };
};

// Create an asynchronous Dictate job for long recordings.
export const createDictateJob = async ({
  audioBuffer,
  mimeType,
  fileName = "audio.webm",
  languageCode,
}) => {
  validateAudio(audioBuffer);

  if (audioBuffer.length > MAX_DICTATE_UPLOAD_SIZE) {
    throw new Error("Audio file exceeds the supported upload size.");
  }

  const formData = new FormData();

  formData.append("file", audioBuffer, {
    filename: fileName,
    contentType: mimeType || "audio/webm",
  });

  formData.append("model", DICTATE_MODEL);

  if (languageCode) {
    formData.append("language_code", languageCode);
  }

  const requestBody = formData.getBuffer();
  const contentLength = requestBody.length;

  let response;

  try {
    response = await fetch(SARVAM_DICTATE_JOBS_URL, {
      method: "POST",
      headers: {
        "api-subscription-key": getApiKey(),
        ...formData.getHeaders(),
        "Content-Length": String(contentLength),
      },
      body: requestBody,
      signal: AbortSignal.timeout(DICTATE_JOB_TIMEOUT),
    });
  } catch (error) {
    console.error("Dictate job fetch error:", error);
    console.error("Underlying cause:", error.cause);
    handleRequestError(
      error,
      "Sarvam Dictate job upload timed out.",
      "Unable to create Dictate job",
    );
  }

  const data = await parseResponse(response);

  if (!data.job_id) {
    throw new Error("Sarvam did not return a Dictate job ID.");
  }

  return {
    jobId: data.job_id,
    jobState: data.job_state,
    model: DICTATE_MODEL,
  };
};

// Retrieve asynchronous Dictate job status and result.
export const getDictateJob = async (jobId) => {
  if (!jobId || typeof jobId !== "string") {
    throw new Error("A valid Dictate job ID is required.");
  }

  let response;

  try {
    response = await fetch(
      `${SARVAM_DICTATE_JOBS_URL}/${encodeURIComponent(jobId)}`,
      {
        method: "GET",
        headers: {
          "api-subscription-key": getApiKey(),
        },
        signal: AbortSignal.timeout(DICTATE_TIMEOUT),
      },
    );
  } catch (error) {
    handleRequestError(
      error,
      "Dictate job status request timed out.",
      "Unable to retrieve Dictate job",
    );
  }

  const data = await parseResponse(response);

  const result = data.result || {};

  return {
    jobId: data.job_id || jobId,
    jobState: data.job_state || null,

    createdAt: data.created_at || null,
    completedAt: data.completed_at || null,
    expiresAt: data.expires_at || null,

    text: result.text || null,
    transcript: result.transcript || null,
    languageCode: result.language_code || null,
    degraded: result.degraded ?? null,
    corrections: result.corrections ?? [],
    usage: result.usage ?? null,
    model: result.model || DICTATE_MODEL,

    error: data.error
      ? {
          code: data.error.code || null,
          message: data.error.message || "Dictate job failed.",
        }
      : null,
  };
};
