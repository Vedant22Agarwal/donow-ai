let currentAudio = null;
let currentAudioUrl = null;
let currentFinish = null;

const cleanupAudio = () => {
  if (currentAudio) {
    currentAudio.onended = null;
    currentAudio.onerror = null;
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }

  currentFinish = null;
};

export const stopAudio = () => {
  const finish = currentFinish;

  if (finish) {
    finish();
  } else {
    cleanupAudio();
  }
};

export const playBase64Audio = async (base64Audio, format = "wav") => {
  if (!base64Audio) {
    throw new Error("No audio data received.");
  }

  stopAudio();

  try {
    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);

    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const mimeType = format === "wav" ? "audio/wav" : `audio/${format}`;

    const audioBlob = new Blob([bytes], { type: mimeType });
    const audioUrl = URL.createObjectURL(audioBlob);
    const audio = new Audio(audioUrl);

    currentAudio = audio;
    currentAudioUrl = audioUrl;

    // Keep this promise pending until audio finishes or is stopped.
    await new Promise((resolve, reject) => {
      let finished = false;

      const finish = (error = null) => {
        if (finished) return;

        finished = true;

        if (currentFinish === finish) {
          cleanupAudio();
        } else {
          audio.pause();
          URL.revokeObjectURL(audioUrl);
        }

        if (error) {
          reject(error);
        } else {
          resolve();
        }
      };

      currentFinish = finish;

      audio.onended = () => finish();

      audio.onerror = () => {
        finish(new Error("Unable to play generated audio."));
      };

      audio.play().catch((error) => finish(error));
    });
  } catch (error) {
    stopAudio();

    throw new Error(error.message || "Unable to play generated audio.");
  }
};
