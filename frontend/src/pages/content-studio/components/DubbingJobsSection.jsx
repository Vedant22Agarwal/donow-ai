import { useCallback, useEffect, useState } from "react";
import {
  Clapperboard,
  RefreshCw,
  Download,
  Clock3,
  Loader2,
  Trash2,
  X,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

import {
  getDubbingJobs,
  getDubbingStatus,
  getDubbingExports,
  deleteDubbingJob,
} from "../../../services/contentStudioService.js";

const getStatusStyle = (status) => {
  switch (status?.toLowerCase()) {
    case "completed":
      return "bg-emerald-500/10 text-emerald-500";
    case "failed":
      return "bg-red-500/10 text-red-500";
    case "processing":
    case "in_progress":
    case "running":
      return "bg-blue-500/10 text-blue-500";
    default:
      return "bg-amber-500/10 text-amber-500";
  }
};

const getProgress = (progress) => {
  const value = Number(progress) || 0;
  return Math.min(100, Math.max(0, value));
};

const getDownloadUrl = (item) =>
  item.download_url ||
  item.downloadUrl ||
  item.file_url ||
  item.fileUrl ||
  item.url ||
  null;

function DubbingJobsSection({ refreshKey = 0 }) {
  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState("");
  const [refreshingJob, setRefreshingJob] = useState(null);
  const [exportsByJob, setExportsByJob] = useState({});

  // Deletion state
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [deletingJobId, setDeletingJobId] = useState(null);
  const [deleteNotice, setDeleteNotice] = useState("");

  useEffect(() => {
    if (!deleteNotice) return;

    const timeoutId = setTimeout(() => {
      setDeleteNotice("");
    }, 12000);

    return () => clearTimeout(timeoutId);
  }, [deleteNotice]);

  // Load the user's dubbing jobs.
  const loadJobs = useCallback(async () => {
    try {
      setLoadingJobs(true);
      setJobsError("");

      const response = await getDubbingJobs();

      // Handle different possible API response structures.
      const payload =
        response?.data?.data ??
        response?.data?.jobs ??
        response?.data ??
        response?.jobs ??
        response;

      const jobList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
          ? payload.data
          : Array.isArray(payload?.jobs)
            ? payload.jobs
            : [];

      setJobs(jobList);
    } catch (err) {
      console.error("Failed to load dubbing jobs:", err);

      setJobsError(
        err.response?.data?.message || "Unable to load your dubbing jobs.",
      );
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs, refreshKey]);

  // Refresh one job and its export information.
  const refreshJob = async (jobId) => {
    try {
      setRefreshingJob(jobId);
      setJobsError("");

      const statusResponse = await getDubbingStatus(jobId);

      const liveData =
        statusResponse?.data?.data || statusResponse?.data || statusResponse;

      setJobs((previous) =>
        previous.map((job) =>
          job.jobId === jobId
            ? {
                ...job,
                status: liveData.status || job.status,
                progress: liveData.progress ?? job.progress,
                errorMessage:
                  liveData.error_message || liveData.errorMessage || "",
              }
            : job,
        ),
      );

      const exportResponse = await getDubbingExports(jobId);

      const exportData =
        exportResponse?.data?.data || exportResponse?.data || exportResponse;

      const exportList = Array.isArray(exportData)
        ? exportData
        : Array.isArray(exportData?.exports)
          ? exportData.exports
          : [];

      setExportsByJob((previous) => ({
        ...previous,
        [jobId]: exportList,
      }));

      await loadJobs();
    } catch (err) {
      console.error("Failed to refresh dubbing job:", err);

      setJobsError(
        err.response?.data?.message ||
          "Unable to refresh this job. Please try again.",
      );
    } finally {
      setRefreshingJob(null);
    }
  };

  // Open the custom deletion confirmation dialog.
  const handleDeleteClick = (job) => {
    setDeleteNotice("");
    setJobsError("");
    setPendingDeletion(job);
  };

  // Delete the job from DoNow AI.
  const confirmDeleteJob = async () => {
    if (!pendingDeletion) return;

    const jobToDelete = pendingDeletion;

    try {
      setDeletingJobId(jobToDelete.jobId);
      setJobsError("");
      setDeleteNotice("");

      await deleteDubbingJob(jobToDelete.jobId);

      // Remove it immediately from the dashboard.
      setJobs((previous) =>
        previous.filter((job) => job.jobId !== jobToDelete.jobId),
      );

      // Remove any cached exports belonging to this job.
      setExportsByJob((previous) => {
        const updated = { ...previous };
        delete updated[jobToDelete.jobId];
        return updated;
      });

      setPendingDeletion(null);

      setDeleteNotice(
        "Dubbing job removed from DoNow AI. The original job may still be retained by Sarvam because remote deletion is not currently available through the documented API.",
      );
    } catch (err) {
      console.error("Failed to delete dubbing job:", err);

      setJobsError(
        err.response?.data?.message ||
          "Unable to delete this dubbing job. Please try again.",
      );
    } finally {
      setDeletingJobId(null);
    }
  };

  return (
    <section className="space-y-5 border-t border-[var(--border)] pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">My Dubbing Jobs</h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Track your audio and video localization jobs.
          </p>
        </div>

        <button
          type="button"
          onClick={loadJobs}
          disabled={loadingJobs}
          className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2 text-sm transition hover:border-violet-500 disabled:opacity-50"
        >
          <RefreshCw size={15} className={loadingJobs ? "animate-spin" : ""} />
          {loadingJobs ? "Refreshing..." : "Refresh jobs"}
        </button>
      </div>

      {/* Deletion feedback */}
      {deleteNotice && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-600 dark:text-amber-400"
        >
          <AlertTriangle size={19} className="mt-0.5 shrink-0" />
          <span>{deleteNotice}</span>
        </div>
      )}

      {jobsError && (
        <div
          role="alert"
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-500"
        >
          {jobsError}
        </div>
      )}

      {loadingJobs ? (
        <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10">
          <Loader2 className="animate-spin text-violet-500" size={22} />
          <span className="ml-3 text-sm text-[var(--text-secondary)]">
            Loading jobs...
          </span>
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-10 text-center">
          <Clapperboard
            size={32}
            className="mx-auto mb-3 text-[var(--text-muted)]"
          />
          <p className="font-medium">No dubbing jobs yet</p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Your created jobs will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const progress = getProgress(job.progress);
            const jobExports = exportsByJob[job.jobId] || [];

            return (
              <article
                key={job.jobId}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6"
              >
                {/* Job details */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-semibold">
                      {job.jobName || "Untitled dubbing job"}
                    </h3>

                    <p className="mt-1 break-all text-xs text-[var(--text-muted)]">
                      Job ID: {job.jobId}
                    </p>

                    <p className="mt-2 text-sm text-[var(--text-secondary)]">
                      {job.sourceLanguage} → {job.targetLanguages?.join(", ")}
                    </p>

                    {job.createdAt && (
                      <p className="mt-2 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                        <Clock3 size={13} />
                        {new Date(job.createdAt).toLocaleString()}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                        job.status,
                      )}`}
                    >
                      {job.status || "queued"}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDeleteClick(job)}
                      disabled={
                        deletingJobId === job.jobId ||
                        refreshingJob === job.jobId
                      }
                      aria-label={`Delete ${job.jobName || "dubbing job"}`}
                      title="Remove dubbing job"
                      className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-red-500/10 hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {deletingJobId === job.jobId ? (
                        <Loader2 size={17} className="animate-spin" />
                      ) : (
                        <Trash2 size={17} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Progress */}
                <div className="mt-5">
                  <div className="mb-2 flex justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">
                      Processing progress
                    </span>
                    <span className="font-semibold">{progress}%</span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                    <div
                      className="h-full rounded-full bg-violet-500 transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Job error */}
                {job.errorMessage && (
                  <div className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-500">
                    {job.errorMessage}
                  </div>
                )}

                {/* Refresh status */}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={
                      refreshingJob === job.jobId || deletingJobId === job.jobId
                    }
                    onClick={() => refreshJob(job.jobId)}
                    className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2 text-sm transition hover:border-violet-500 disabled:opacity-50"
                  >
                    {refreshingJob === job.jobId ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <RefreshCw size={15} />
                    )}
                    Check status
                  </button>
                </div>

                {/* Available exports */}
                {jobExports.length > 0 && (
                  <div className="mt-5 border-t border-[var(--border)] pt-4">
                    <h4 className="mb-3 text-sm font-semibold">
                      Available exports
                    </h4>

                    <div className="flex flex-wrap gap-3">
                      {jobExports.map((item, index) => {
                        const downloadUrl = getDownloadUrl(item);
                        const exportType =
                          item.export_type || item.exportType || "file";
                        const exportStatus = item.status || "pending";

                        return (
                          <div
                            key={
                              item.id ||
                              item.export_id ||
                              item.exportId ||
                              `${exportType}-${index}`
                            }
                            className="flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border)] px-3 py-3"
                          >
                            <div className="rounded-lg bg-violet-500/10 p-2 text-violet-500">
                              <Download size={17} />
                            </div>

                            <div className="min-w-0">
                              <p className="text-xs font-semibold uppercase">
                                {exportType}
                              </p>
                              <p className="text-xs text-[var(--text-muted)]">
                                {item.target_language ||
                                  item.targetLanguage ||
                                  "Translated"}
                              </p>
                            </div>

                            {downloadUrl && exportStatus === "completed" ? (
                              <a
                                href={downloadUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-2 text-sm font-semibold text-violet-500 hover:underline"
                              >
                                Download
                              </a>
                            ) : (
                              <span className="ml-2 text-xs text-[var(--text-muted)]">
                                {exportStatus}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Custom deletion confirmation dialog */}
      {pendingDeletion && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingJobId) {
              setPendingDeletion(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dubbing-title"
            aria-describedby="delete-dubbing-description"
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
                  <Trash2 size={21} />
                </div>

                <div>
                  <h3 id="delete-dubbing-title" className="font-semibold">
                    Remove dubbing job?
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    This removes the job from your DoNow AI account.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPendingDeletion(null)}
                disabled={Boolean(deletingJobId)}
                aria-label="Close confirmation"
                className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p
              id="delete-dubbing-description"
              className="mt-5 text-sm leading-relaxed text-[var(--text-secondary)]"
            >
              Are you sure you want to remove{" "}
              <span className="font-semibold text-[var(--text-primary)]">
                "{pendingDeletion.jobName || "Untitled dubbing job"}"
              </span>
              ?
            </p>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-600 dark:text-amber-400">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                Remote deletion from Sarvam is not currently available through
                its documented API. The original job may still be retained by
                Sarvam.
              </span>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPendingDeletion(null)}
                disabled={Boolean(deletingJobId)}
                className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-semibold transition hover:border-violet-500 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmDeleteJob}
                disabled={Boolean(deletingJobId)}
                className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingJobId ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Removing...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Remove job
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default DubbingJobsSection;
