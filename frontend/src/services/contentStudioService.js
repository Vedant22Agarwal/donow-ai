import api from "./api";

// Create a new dubbing job
export const createDubbingJob = async ({
  media,
  sourceLanguage,
  targetLanguages,
  numSpeakers = 1,
  jobName,
}) => {
  const formData = new FormData();

  formData.append("media", media);
  formData.append("sourceLanguage", sourceLanguage);
  formData.append("targetLanguages", JSON.stringify(targetLanguages));
  formData.append("numSpeakers", String(numSpeakers));

  if (jobName) {
    formData.append("jobName", jobName);
  }

  const response = await api.post("/content-studio/dubbing", formData, {
    headers: {
      "Content-Type": undefined,
    },
  });

  return response.data;
};

// Get all previous dubbing jobs
export const getDubbingJobs = async () => {
  const response = await api.get("/content-studio/dubbing");
  return response.data;
};

// Get live processing status
export const getDubbingStatus = async (jobId) => {
  const response = await api.get(`/content-studio/dubbing/${jobId}/status`);

  return response.data;
};

// Get export status and download URLs
export const getDubbingExports = async (jobId) => {
  const response = await api.get(`/content-studio/dubbing/${jobId}/exports`);

  return response.data;
};


// Create a cloned voice
export const createClonedVoice = async ({
  referenceAudio,
  name,
  language,
  style,
  gender,
  consentGiven,
}) => {
  const formData = new FormData();

  formData.append("referenceAudio", referenceAudio);
  formData.append("name", name);
  formData.append("language", language);
  formData.append("consentGiven", String(consentGiven));

  if (style) formData.append("style", style);
  if (gender) formData.append("gender", gender);

  const response = await api.post("/content-studio/voices", formData);

  return response.data;
};

// Get authenticated user's cloned voices
export const getClonedVoices = async () => {
  const response = await api.get("/content-studio/voices");
  return response.data;
};

// Generate speech using a cloned voice
export const generateClonedSpeech = async ({
  voiceId,
  text,
  languageCode,
  outputAudioCodec = "mp3",
}) => {
  const response = await api.post(
    `/content-studio/voices/${encodeURIComponent(voiceId)}/generate`,
    {
      text,
      languageCode,
      outputAudioCodec,
    },
    {
      responseType: "blob",
    }
  );

  return response.data;
};

// Delete a cloned voice
export const deleteClonedVoice = async (voiceId) => {
  const response = await api.delete(
    `/content-studio/voices/${encodeURIComponent(voiceId)}`
  );

  return response.data;
};

export const deleteDubbingJob = async (jobId) => {
  const response = await api.delete(
    `/content-studio/dubbing/${encodeURIComponent(jobId)}`
  );

  return response.data;
};