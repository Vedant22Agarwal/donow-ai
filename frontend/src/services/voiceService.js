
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
