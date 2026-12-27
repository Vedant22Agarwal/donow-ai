
let currentAudio = null;
let currentAudioUrl = null;

export const stopAudio = () => {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }

  if (currentAudioUrl) {
    URL.revokeObjectURL(currentAudioUrl);
    currentAudioUrl = null;
  }
};

export const playBase64Audio = async (base64Audio, format = "wav") => {
  if (!base64Audio) {
    throw new Error("No audio data received.");
  }

  // Stop previously playing audio.
  stopAudio();

  try {
    const binaryString = atob(base64Audio);
    const bytes = new Uint8Array(binaryString.length);

    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    const mimeType = format === "wav" ? "audio/wav" : `audio/${format}`;

    const audioBlob = new Blob([bytes], {
      type: mimeType,
    });

    currentAudioUrl = URL.createObjectURL(audioBlob);
    currentAudio = new Audio(currentAudioUrl);

    await currentAudio.play();

    currentAudio.onended = () => {
      stopAudio();
    };

    currentAudio.onerror = () => {
      stopAudio();
    };

  } catch (error) {
    stopAudio();
    throw new Error("Unable to play generated audio.");
  }
};
