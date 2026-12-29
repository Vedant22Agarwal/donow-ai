
import { useRef, useState } from "react";
import {
  Upload,
  Video,
  Music2,
  X,
  Languages,
  Sparkles,
  Loader2,
  Clapperboard,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

import { createDubbingJob } from "../../../services/contentStudioService.js";

const LANGUAGES = [
  { code: "en-IN", name: "English" },
  { code: "hi-IN", name: "Hindi" },
  { code: "bn-IN", name: "Bengali" },
  { code: "gu-IN", name: "Gujarati" },
  { code: "kn-IN", name: "Kannada" },
  { code: "ml-IN", name: "Malayalam" },
  { code: "mr-IN", name: "Marathi" },
  { code: "od-IN", name: "Odia" },
  { code: "pa-IN", name: "Punjabi" },
  { code: "ta-IN", name: "Tamil" },
  { code: "te-IN", name: "Telugu" },
];

const MAX_FILE_SIZE = 100 * 1024 * 1024;

const ALLOWED_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/x-matroska",
  "video/webm",
  "video/x-msvideo",
  "video/x-flv",
  "video/x-ms-wmv",
  "audio/wav",
  "audio/x-wav",
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/aac",
  "audio/ogg",
  "audio/flac",
];

function DubbingSection({ onJobCreated }) {
  const fileInputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [sourceLanguage, setSourceLanguage] = useState("en-IN");
  const [targetLanguages, setTargetLanguages] = useState(["hi-IN"]);
  const [jobName, setJobName] = useState("");
  const [numSpeakers, setNumSpeakers] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleFile = (selectedFile) => {
    setError("");
    setSuccess("");

    if (!selectedFile) return;

    if (selectedFile.size > MAX_FILE_SIZE) {
      setFile(null);
      setError("File size must not exceed 100 MB.");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    const isSupported =
      ALLOWED_TYPES.includes(selectedFile.type) ||
      /\.(mp4|mov|mkv|webm|avi|flv|wmv|wav|mp3|mpeg|m4a|aac|ogg|flac)$/i.test(
        selectedFile.name
      );

    if (!isSupported) {
      setFile(null);
      setError("Please upload a supported audio or video file.");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      return;
    }

    setFile(selectedFile);
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const removeFile = () => {
    setFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const toggleTargetLanguage = (languageCode) => {
    setTargetLanguages((previous) =>
      previous.includes(languageCode)
        ? previous.filter((code) => code !== languageCode)
        : [...previous, languageCode]
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const selectedFile =
      file || fileInputRef.current?.files?.[0];

    if (!selectedFile) {
      setError("Please upload an audio or video file.");
      return;
    }

    if (targetLanguages.length === 0) {
      setError("Select at least one target language.");
      return;
    }

    if (targetLanguages.includes(sourceLanguage)) {
      setError("Source language cannot also be a target language.");
      return;
    }

    try {
      setSubmitting(true);

      const result = await createDubbingJob({
        media: selectedFile,
        sourceLanguage,
        targetLanguages,
        numSpeakers,
        jobName: jobName.trim() || undefined,
      });

      const createdJobId = result?.data?.jobId;

      setSuccess(
        createdJobId
          ? `Dubbing job created successfully. Job ID: ${createdJobId}`
          : "Dubbing job created successfully."
      );

      setFile(null);
      setJobName("");

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }

      // Ask the parent to refresh the jobs dashboard.
      if (onJobCreated) {
        await onJobCreated();
      }
    } catch (err) {
      console.error("Dubbing job creation failed:", err);

      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Unable to create dubbing job. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Upload form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* File upload */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-xl bg-violet-500/10 p-2.5 text-violet-500">
              <Upload size={21} />
            </div>

            <div>
              <h2 className="font-semibold">Upload your media</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                MP4, MOV, MKV, WebM, WAV, MP3 and more
              </p>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,audio/*"
            className="hidden"
            onChange={(event) =>
              handleFile(event.target.files?.[0])
            }
          />

          {!file ? (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--border)] px-4 py-12 text-center transition hover:border-violet-500 hover:bg-violet-500/5"
            >
              <div className="mb-4 rounded-full bg-violet-500/10 p-4 text-violet-500">
                <Upload size={27} />
              </div>

              <p className="font-semibold">
                Click to upload your audio or video
              </p>

              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Maximum file size: 100 MB
              </p>
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-violet-500/30 bg-violet-500/5 p-4">
              <div className="rounded-lg bg-violet-500/10 p-3 text-violet-500">
                {file.type.startsWith("video/") ? (
                  <Video size={23} />
                ) : (
                  <Music2 size={23} />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {file.name}
                </p>

                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {formatFileSize(file.size)}
                </p>
              </div>

              <button
                type="button"
                onClick={removeFile}
                className="rounded-lg p-2 text-[var(--text-secondary)] hover:bg-red-500/10 hover:text-red-500"
                aria-label="Remove uploaded file"
              >
                <X size={19} />
              </button>
            </div>
          )}
        </section>

        {/* Language settings */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
          <div className="mb-6 flex items-center gap-3">
            <div className="rounded-xl bg-violet-500/10 p-2.5 text-violet-500">
              <Languages size={21} />
            </div>

            <div>
              <h2 className="font-semibold">Language settings</h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Choose the original and translated languages.
              </p>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Source language
              </label>

              <select
                value={sourceLanguage}
                onChange={(event) => {
                  const nextLanguage = event.target.value;

                  setSourceLanguage(nextLanguage);

                  setTargetLanguages((previous) =>
                    previous.filter(
                      (code) => code !== nextLanguage
                    )
                  );
                }}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
              >
                {LANGUAGES.map((language) => (
                  <option
                    key={language.code}
                    value={language.code}
                  >
                    {language.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-3 block text-sm font-medium">
                Target languages
              </label>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {LANGUAGES.filter(
                  (language) =>
                    language.code !== sourceLanguage
                ).map((language) => {
                  const selected = targetLanguages.includes(
                    language.code
                  );

                  return (
                    <button
                      key={language.code}
                      type="button"
                      onClick={() =>
                        toggleTargetLanguage(language.code)
                      }
                      className={`rounded-xl border px-3 py-3 text-left text-sm transition ${
                        selected
                          ? "border-violet-500 bg-violet-500/10 text-violet-500"
                          : "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:border-violet-500/50"
                      }`}
                    >
                      <span className="flex items-center justify-between gap-2">
                        {language.name}
                        {selected && <Sparkles size={15} />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="mt-3 text-xs text-[var(--text-muted)]">
                {targetLanguages.length} target language(s) selected
              </p>
            </div>
          </div>
        </section>

        {/* Advanced settings */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
          <h2 className="mb-5 font-semibold">
            Additional settings
          </h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium">
                Job name
              </label>

              <input
                type="text"
                value={jobName}
                onChange={(event) =>
                  setJobName(event.target.value)
                }
                placeholder="e.g. Introduction to DSA"
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">
                Number of speakers
              </label>

              <select
                value={numSpeakers}
                onChange={(event) =>
                  setNumSpeakers(Number(event.target.value))
                }
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
              >
                <option value={1}>1 speaker</option>
                <option value={2}>2 speakers</option>
                <option value={3}>3 speakers</option>
                <option value={4}>4 speakers</option>
                <option value={5}>5 speakers</option>
                <option value={-1}>Auto detect speakers</option>
              </select>
            </div>
          </div>
        </section>

        {/* Feedback */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-500"
          >
            <AlertCircle
              size={18}
              className="mt-0.5 shrink-0"
            />
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-500"
          >
            <CheckCircle2
              size={18}
              className="mt-0.5 shrink-0"
            />
            <span className="break-all">{success}</span>
          </div>
        )}

        {/* Submit */}
        <button
          type="submit"
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-4 font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {submitting ? (
            <>
              <Loader2
                size={19}
                className="animate-spin"
              />
              Creating dubbing job...
            </>
          ) : (
            <>
              <Clapperboard size={19} />
              Start AI Dubbing
            </>
          )}
        </button>
      </form>
    </section>
  );
}

export default DubbingSection;
