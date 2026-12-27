import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../../services/api";

import {
  ArrowLeft,
  Target,
  Loader2,
  AlertCircle,
  Sparkles,
  CalendarDays,
  Flag,
  FileText,
  Mic,
  MicOff,
  AudioLines,
  CheckCircle2,
} from "lucide-react";

const INITIAL_FORM = {
  title: "",
  description: "",
  category: "career",
  priority: "medium",
  deadline: "",
};

const MAX_RECORDING_SECONDS = 25;

function getTodayDate() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  return formatter.format(new Date());
}

function CreateGoal() {
  const navigate = useNavigate();
  const location = useLocation();

  const documentId = location.state?.documentId;
  const goalProposal = location.state?.goalProposal;

  const [form, setForm] = useState(() => ({
    ...INITIAL_FORM,
    ...(goalProposal || {}),
  }));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Voice recording state
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceError, setVoiceError] = useState("");

  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const recordingStartedRef = useRef(false);

  const isDocumentGoal = Boolean(documentId);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      if (
        mediaRecorderRef.current &&
        mediaRecorderRef.current.state !== "inactive"
      ) {
        mediaRecorderRef.current.stop();
      }

      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const uploadRecording = async (audioBlob) => {
    try {
      setTranscribing(true);
      setVoiceError("");

      const extension = audioBlob.type.includes("mp4")
        ? "mp4"
        : audioBlob.type.includes("ogg")
          ? "ogg"
          : "webm";

      const audioFile = new File(
        [audioBlob],
        `recording-${Date.now()}.${extension}`,
        { type: audioBlob.type || "audio/webm" },
      );

      const formData = new FormData();
      formData.append("audio", audioFile);

      const response = await api.post("/voice/transcribe", formData, {
        headers: {
          "Content-Type": undefined,
        },
      });

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Unable to transcribe recording.",
        );
      }

      const transcript = response.data.data?.transcript?.trim();

      if (!transcript) {
        throw new Error("No speech was detected in the recording.");
      }

      setForm((previous) => ({
        ...previous,
        description: previous.description
          ? `${previous.description.trim()}\n\n${transcript}`
          : transcript,
      }));

      setSuccess("Voice transcription added to your description.");
    } catch (err) {
      setVoiceError(
        err.response?.data?.message ||
          err.message ||
          "Unable to transcribe your recording.",
      );
    } finally {
      setTranscribing(false);
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }

    setRecording(false);
  };

  const startRecording = async () => {
    try {
      setVoiceError("");
      setSuccess("");

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Your browser does not support microphone recording.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      mediaStreamRef.current = stream;
      audioChunksRef.current = [];

      const supportedTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];

      const mimeType = supportedTypes.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      recordingStartedRef.current = false;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;

        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        if (!recordingStartedRef.current) {
          return;
        }

        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        audioChunksRef.current = [];

        if (!blob.size) {
          setVoiceError("The recording is empty. Please try again.");
          return;
        }

        await uploadRecording(blob);
      };

      recorder.onerror = () => {
        setVoiceError("An error occurred while recording audio.");
        setRecording(false);
      };

      recorder.start();
      recordingStartedRef.current = true;

      setRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((previous) => {
          const next = previous + 1;

          if (next >= MAX_RECORDING_SECONDS) {
            stopRecording();
            return MAX_RECORDING_SECONDS;
          }

          return next;
        });
      }, 1000);
    } catch (err) {
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;

      setRecording(false);
      setVoiceError(
        err.message ||
          "Unable to access your microphone. Please check microphone permissions.",
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.title.trim()) {
      setError("Please enter a goal title.");
      return;
    }

    if (recording || transcribing) {
      setError("Please finish voice recording and transcription first.");
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
        deadline: form.deadline
          ? new Date(`${form.deadline}T23:59:59+05:30`).toISOString()
          : null,
      };

      let response;

      if (isDocumentGoal) {
        // Explicitly approve the AI-generated proposal after user review.
        response = await api.post(`/documents/${documentId}/approve-goal`, {
          goal: payload,
        });
      } else {
        // Normal manual goal creation.
        response = await api.post("/goals", payload);
      }

      if (!response.data.success) {
        throw new Error(response.data.message || "Unable to create goal.");
      }

      navigate("/goals", {
        replace: true,
        state: {
          message: isDocumentGoal
            ? "Goal created successfully from your document!"
            : "Goal created successfully!",
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to create goal. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="space-y-4">
        <Link
          to={isDocumentGoal ? "/documents" : "/goals"}
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
        >
          <ArrowLeft size={17} />
          {isDocumentGoal ? "Back to documents" : "Back to goals"}
        </Link>

        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500">
            <Target size={24} />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              Create a goal
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Define what you want to achieve. DoNow AI will help you turn it
              into actionable steps.
            </p>
          </div>
        </div>
      </div>

      {/* AI proposal banner */}
      {isDocumentGoal && (
        <div className="flex items-start gap-3 rounded-xl border border-violet-500/20 bg-violet-500/5 p-4">
          <Sparkles size={20} className="mt-0.5 shrink-0 text-violet-500" />

          <div>
            <p className="font-semibold text-[var(--text-primary)]">
              AI-generated goal proposal
            </p>
            <p className="mt-1 text-sm leading-6 text-[var(--text-secondary)]">
              This goal was suggested using your uploaded document. Review the
              details and edit anything you want before creating it.
            </p>
          </div>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-500">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Success */}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-600">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" />
          <p>{success}</p>
        </div>
      )}

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-7"
      >
        {/* Title */}
        <div className="space-y-2">
          <label
            htmlFor="title"
            className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
          >
            <Target size={16} />
            Goal title
          </label>

          <input
            id="title"
            name="title"
            type="text"
            value={form.title}
            onChange={handleChange}
            maxLength={150}
            required
            placeholder="e.g. Prepare for software engineering interviews"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-secondary)] focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
          />

          <p className="text-right text-xs text-[var(--text-secondary)]">
            {form.title.length}/150
          </p>
        </div>

        {/* Description */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="description"
              className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
            >
              <FileText size={16} />
              Description
            </label>

            <span className="text-xs text-[var(--text-secondary)]">
              You can type or use your voice
            </span>
          </div>

          <textarea
            id="description"
            name="description"
            value={form.description}
            onChange={handleChange}
            rows={5}
            maxLength={1000}
            placeholder="Describe what you want to achieve..."
            className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm leading-6 text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-secondary)] focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
          />

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-[var(--text-secondary)]">
              {form.description.length}/1000
            </p>

            <p className="text-xs text-[var(--text-secondary)]">
              Transcribed text remains editable.
            </p>
          </div>

          {/* Voice controls */}
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3">
            {!recording ? (
              <button
                type="button"
                onClick={startRecording}
                disabled={transcribing || submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Mic size={17} />
                Record voice
              </button>
            ) : (
              <button
                type="button"
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                <MicOff size={17} />
                Stop recording
              </button>
            )}

            {recording && (
              <div className="flex items-center gap-2 text-sm text-red-500">
                <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
                Recording {recordingSeconds}s / {MAX_RECORDING_SECONDS}s
              </div>
            )}

            {transcribing && (
              <div className="flex items-center gap-2 text-sm text-violet-500">
                <Loader2 size={16} className="animate-spin" />
                Transcribing audio...
              </div>
            )}

            {!recording && !transcribing && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <AudioLines size={16} />
                Saaras speech-to-text
              </div>
            )}
          </div>

          {voiceError && (
            <div className="flex items-start gap-2 text-sm text-red-500">
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
              <p>{voiceError}</p>
            </div>
          )}
        </div>

        {/* Category and priority */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              htmlFor="category"
              className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
            >
              <FileText size={16} />
              Category
            </label>

            <select
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
            >
              <option value="career">Career</option>
              <option value="education">Education</option>
              <option value="personal">Personal</option>
              <option value="health">Health</option>
              <option value="finance">Finance</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="priority"
              className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
            >
              <Flag size={16} />
              Priority
            </label>

            <select
              id="priority"
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        {/* Deadline */}
        <div className="space-y-2">
          <label
            htmlFor="deadline"
            className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
          >
            <CalendarDays size={16} />
            Deadline
            <span className="font-normal text-[var(--text-secondary)]">
              (optional)
            </span>
          </label>

          <input
            id="deadline"
            name="deadline"
            type="date"
            value={form.deadline}
            min={getTodayDate()}
            onChange={handleChange}
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-violet-500 focus:ring-2 focus:ring-violet-500/10"
          />

          <p className="text-xs text-[var(--text-secondary)]">
            You can leave this empty if your goal has no fixed deadline.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:justify-end">
          <Link
            to={isDocumentGoal ? "/documents" : "/goals"}
            className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] px-5 py-3 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--background)]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={submitting || recording || transcribing}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Creating goal...
              </>
            ) : (
              <>
                <CheckCircle2 size={17} />
                Create goal
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateGoal;
