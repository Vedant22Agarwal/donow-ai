const SARVAM_DUBBING_URL = "https://api.sarvam.ai/dubbing";

const getApiKey = () => {
  const apiKey = process.env.SARVAM_API_KEY;

  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured");
  }

  return apiKey;
};

// Common authenticated Sarvam API request
const dubbingRequest = async (endpoint, options = {}) => {
  const response = await fetch(`${SARVAM_DUBBING_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "api-subscription-key": getApiKey(),
      ...options.headers,
    },
    signal: AbortSignal.timeout(options.timeout ?? 60000),
  });

  const data = await response.json();

  if (!response.ok) {
    console.error("Sarvam Dubbing API error:", {
      status: response.status,
      details: data,
    });

    throw new Error(
      data.message || `Sarvam Dubbing API failed (${response.status})`,
    );
  }

  return data;
};

// 1. Create a dubbing job
export const createDubbingJob = async ({
  sourceLanguage,
  targetLanguages,
  exportOptions = ["video", "srt"],
  voiceCloning = true,
  numSpeakers = 1,
  jobName,
}) => {
  if (!sourceLanguage || !targetLanguages?.length) {
    throw new Error("Source language and target languages are required");
  }

  return dubbingRequest("/jobs", {
    method: "POST",
    body: JSON.stringify({
      src_lang: sourceLanguage,
      target_langs: targetLanguages,
      export_options: exportOptions,
      voice_cloning: voiceCloning,
      num_speakers: numSpeakers,
      ...(jobName && { job_name: jobName }),
      editor_flow: false,
    }),
  });
};

// 2. Upload media to Sarvam's temporary signed URL
export const uploadDubbingMedia = async ({
  uploadUrl,
  fileBuffer,
  mimeType,
}) => {
  if (!uploadUrl || !fileBuffer || !mimeType) {
    throw new Error("Upload URL, file buffer and MIME type are required");
  }

  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": mimeType,
      "x-ms-blob-type": "BlockBlob",
    },
    body: fileBuffer,
    signal: AbortSignal.timeout(120000),
  });

  if (!response.ok) {
    const errorText = await response.text();

    console.error("Dubbing media upload failed:", {
      status: response.status,
      details: errorText,
    });

    throw new Error(`Media upload failed (${response.status})`);
  }

  return {
    success: true,
    message: "Media uploaded successfully",
  };
};

// 3. Start dubbing
export const startDubbingJob = async (jobId) => {
  if (!jobId) {
    throw new Error("Dubbing job ID is required");
  }

  return dubbingRequest(`/jobs/${encodeURIComponent(jobId)}/start`, {
    method: "POST",
    body: JSON.stringify({}),
  });
};

// 4. Get live processing status
export const getDubbingLiveStatus = async (jobId) => {
  if (!jobId) {
    throw new Error("Dubbing job ID is required");
  }

  return dubbingRequest(`/jobs/${encodeURIComponent(jobId)}/live-status`, {
    method: "GET",
  });
};

// 5. Get downloadable exports
export const getDubbingExportStatus = async (jobId) => {
  if (!jobId) {
    throw new Error("Dubbing job ID is required");
  }

  return dubbingRequest(`/jobs/${encodeURIComponent(jobId)}/export-status`, {
    method: "GET",
  });
};
