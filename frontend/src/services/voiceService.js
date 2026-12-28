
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


export const dictateAudio = async ({
  audio,
  languageCode,
}) => {
  if (!audio) {
    throw new Error("Audio recording is required.");
  }

  const formData = new FormData();

  formData.append("audio", audio, audio.name || "dictation.webm");

  if (languageCode) {
    formData.append("languageCode", languageCode);
  }

  const response = await api.post("/voice/dictate", formData);

  return response.data.data;
};