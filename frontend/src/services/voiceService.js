import api from "./api";

export const synthesizeSpeech = async ({
  text,
  languageCode = "en-IN",
  speaker,
  pace = 1,
}) => {
  const response = await api.post("/voice/synthesize", {
    text,
    languageCode,
    ...(speaker && { speaker }),
    pace,
  });

  return response.data.data;
};

export const translateText = async ({
  input,
  sourceLanguage = "auto",
  targetLanguage,
  mode = "modern-colloquial",
  outputScript,
  speakerGender,
}) => {
  const response = await api.post("/voice/translate", {
    input,
    sourceLanguage,
    targetLanguage,
    mode,
    ...(outputScript && { outputScript }),
    ...(speakerGender && { speakerGender }),
  });

  return response.data.data;
};

// Synchronous Dictate for recordings up to 30 seconds.
export const dictateAudio = async ({ audio, languageCode }) => {
  if (!audio || audio.size === 0) {
    throw new Error("A valid audio recording is required.");
  }

  const formData = new FormData();

  formData.append("audio", audio, audio.name || "dictation.webm");

  if (languageCode) {
    formData.append("languageCode", languageCode);
  }

  const response = await api.post("/voice/dictate", formData, {
    headers: {
      "Content-Type": undefined,
    },
  });

  return response.data.data;
};

// Create an asynchronous Dictate job for long recordings.
export const createDictateJob = async ({ audio, languageCode }) => {
  if (!audio || audio.size === 0) {
    throw new Error("A valid audio recording is required.");
  }

  const formData = new FormData();

  formData.append("audio", audio, audio.name || "dictation.webm");

  if (languageCode) {
    formData.append("languageCode", languageCode);
  }

  const response = await api.post("/voice/dictate/jobs", formData, {
    headers: {
      "Content-Type": undefined,
    },
  });

  return response.data.data;
};

// Retrieve the status and result of an asynchronous Dictate job.
export const getDictateJob = async (jobId) => {
  if (!jobId) {
    throw new Error("A valid Dictate job ID is required.");
  }

  const response = await api.get(
    `/voice/dictate/jobs/${encodeURIComponent(jobId)}`,
  );

  return response.data.data;
};
