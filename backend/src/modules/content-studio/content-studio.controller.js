import {
  createDubbingJob,
  uploadDubbingMedia,
  startDubbingJob,
  getDubbingLiveStatus,
  getDubbingExportStatus,
} from "./services/dubbing.service.js";

import DubbingJob from "./content-studio.model.js";

const ALLOWED_MIME_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/x-matroska",
  "video/webm",
  "video/x-msvideo",
  "video/x-flv",
  "video/x-ms-wmv",
  "audio/wav",
  "audio/mpeg",
  "audio/mp4",
  "audio/x-m4a",
];

// Create a new dubbing job
export const createDubbing = async (req, res) => {
  try {
    // Verify authentication first
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required. Please log in again.",
      });
    }

    const { sourceLanguage, targetLanguages, jobName, numSpeakers } = req.body;

    // Validate media
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload an audio or video file.",
      });
    }

    if (!sourceLanguage || !targetLanguages) {
      return res.status(400).json({
        success: false,
        message: "Source language and target languages are required.",
      });
    }

    // Parse target languages
    let parsedTargetLanguages;

    try {
      parsedTargetLanguages = JSON.parse(targetLanguages);
    } catch {
      return res.status(400).json({
        success: false,
        message: "targetLanguages must be a JSON array of language codes.",
      });
    }

    if (
      !Array.isArray(parsedTargetLanguages) ||
      parsedTargetLanguages.length === 0 ||
      !parsedTargetLanguages.every(
        (language) =>
          typeof language === "string" && language.trim().length > 0,
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide at least one valid target language.",
      });
    }

    // Validate MIME type
    if (!ALLOWED_MIME_TYPES.includes(req.file.mimetype)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported audio/video file format.",
      });
    }

    // Validate speaker count
    const speakers = numSpeakers === undefined ? 1 : Number(numSpeakers);

    if (
      !Number.isInteger(speakers) ||
      (speakers !== -1 && (speakers < 1 || speakers > 10))
    ) {
      return res.status(400).json({
        success: false,
        message: "numSpeakers must be between 1 and 10, or -1.",
      });
    }

    // 1. Create Sarvam dubbing job
    const finalJobName = jobName?.trim() || req.file.originalname;

    const created = await createDubbingJob({
      sourceLanguage,
      targetLanguages: parsedTargetLanguages,
      exportOptions: ["video", "srt"],
      voiceCloning: true,
      numSpeakers: speakers,
      jobName: finalJobName,
    });

    const jobId = created.data?.job_id;
    const uploadUrl = created.data?.upload_url;

    if (!jobId || !uploadUrl) {
      throw new Error("Sarvam did not return a valid job ID or upload URL.");
    }

    // 2. Upload media to Sarvam
    await uploadDubbingMedia({
      uploadUrl,
      fileBuffer: req.file.buffer,
      mimeType: req.file.mimetype,
    });

    // 3. Start processing
    const started = await startDubbingJob(jobId);

    // 4. Save job in MongoDB
    const savedJob = await DubbingJob.create({
      user: req.user._id,
      jobId,
      jobName: finalJobName,
      sourceLanguage,
      targetLanguages: parsedTargetLanguages,
      status: started.data?.status || "queued",
      progress: 0,
    });

    // 5. Return safe response
    return res.status(201).json({
      success: true,
      message: "Dubbing job created and processing started.",
      data: {
        id: savedJob._id,
        jobId: savedJob.jobId,
        jobName: savedJob.jobName,
        sourceLanguage: savedJob.sourceLanguage,
        targetLanguages: savedJob.targetLanguages,
        status: savedJob.status,
        progress: savedJob.progress,
      },
    });
  } catch (error) {
    console.error("Create dubbing error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to create dubbing job.",
    });
  }
};

// Get status of an authenticated user's job
export const getDubbingStatus = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { jobId } = req.params;

    const job = await DubbingJob.findOne({
      jobId,
      user: req.user._id,
    });

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Dubbing job not found.",
      });
    }

    const result = await getDubbingLiveStatus(jobId);

    const liveData = result.data;

    // Update our database with latest status
    job.status = liveData.status || job.status;

    if (typeof liveData.progress === "number") {
      job.progress = liveData.progress;
    }

    job.errorMessage = liveData.error_message || null;
    job.lastSyncedAt = new Date();

    await job.save();

    return res.status(200).json({
      success: true,
      data: liveData,
    });
  } catch (error) {
    console.error("Get dubbing status error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to retrieve dubbing status.",
    });
  }
};

// Get exports of an authenticated user's job
export const getDubbingExports = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { jobId } = req.params;

    const job = await DubbingJob.findOne({
      jobId,
      user: req.user._id,
    });

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Dubbing job not found.",
      });
    }

    const result = await getDubbingExportStatus(jobId);

    const exports = result.data?.exports || [];

    // Save export metadata, never signed download URLs
    job.exports = exports.map((item) => ({
      exportId: item.id,
      exportType: item.export_type,
      targetLanguage: item.target_language,
      status: item.status,
      completedAt: item.completed_at ? new Date(item.completed_at) : null,
    }));

    job.lastSyncedAt = new Date();

    await job.save();

    // URLs are returned for immediate use, not persisted
    return res.status(200).json({
      success: true,
      data: result.data,
    });
  } catch (error) {
    console.error("Get dubbing exports error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to retrieve dubbing exports.",
    });
  }
};

// Get all dubbing jobs belonging to the logged-in user
export const getMyDubbingJobs = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const jobs = await DubbingJob.find({
      user: req.user._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: jobs.length,
      data: jobs,
    });
  } catch (error) {
    console.error("Get dubbing jobs error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch dubbing jobs.",
    });
  }
};

// Permanently delete a dubbing job from DoNow AI's database
export const deleteDubbingJob = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const { jobId } = req.params;

    if (!jobId) {
      return res.status(400).json({
        success: false,
        message: "Dubbing job ID is required.",
      });
    }

    const job = await DubbingJob.findOne({
      jobId,
      user: req.user._id,
    });

    if (!job) {
      return res.status(404).json({
        success: false,
        message: "Dubbing job not found or you do not have access.",
      });
    }

    // Remove the job from DoNow AI.
    await DubbingJob.deleteOne({
      _id: job._id,
      user: req.user._id,
    });

    return res.status(200).json({
      success: true,
      message: "Dubbing job deleted from DoNow AI.",
      data: {
        jobId,
        localDeletion: "completed",
        sarvamDeletion: "not_supported_by_documented_api",
      },
    });
  } catch (error) {
    console.error("Delete dubbing job error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete dubbing job.",
    });
  }
};
