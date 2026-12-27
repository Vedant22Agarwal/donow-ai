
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
