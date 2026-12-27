import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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

function CreateGoal() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "career",
    priority: "medium",
    deadline: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState("");
  const [recordingTime, setRecordingTime] = useState(0);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const recordingStartRef = useRef(null);

  const MAX_RECORDING_SECONDS = 25;

  const stopRecordingTimer = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
  };

  const releaseMicrophone = () => {
    streamRef.current?.getTracks().forEach((track) => {
      track.stop();
    });

    streamRef.current = null;
  };

  useEffect(() => {
    return () => {
      stopRecordingTimer();

      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.stop();
      }

      releaseMicrophone();
    };
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const uploadRecording = async (audioBlob, mimeType) => {
    try {
      setTranscribing(true);
      setVoiceMessage("Transcribing your voice...");
      setError("");

      const extension = mimeType.includes("mp4")
        ? "mp4"
        : mimeType.includes("ogg")
          ? "ogg"
          : mimeType.includes("wav")
            ? "wav"
            : "webm";

      const audioFile = new File([audioBlob], `donow-recording.${extension}`, {
        type: mimeType,
      });

      const formData = new FormData();
      formData.append("audio", audioFile);

      const response = await api.post("/voice/transcribe", formData, {
        headers: {
          "Content-Type": undefined,
        },
      });

      const transcript = response.data?.data?.transcript;

      if (!transcript?.trim()) {
        throw new Error("No speech was recognized. Please try again.");
      }

      setForm((previous) => ({
        ...previous,
        description: previous.description.trim()
          ? `${previous.description.trim()}\n${transcript.trim()}`
          : transcript.trim(),
      }));

      setVoiceMessage("Transcription added to your description.");
    } catch (err) {
      setVoiceMessage("");

      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to transcribe your recording.",
      );
    } finally {
      setTranscribing(false);
    }
  };

  const startRecording = async () => {
    try {
      setError("");
      setVoiceMessage("");

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Microphone access is not supported in this browser.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;

      const supportedMimeTypes = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ];

      const mimeType = supportedMimeTypes.find((type) =>
        MediaRecorder.isTypeSupported(type),
      );

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stopRecordingTimer();
        releaseMicrophone();

        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        chunksRef.current = [];

        if (audioBlob.size === 0) {
          setError("Recording was empty. Please try again.");
          return;
        }

        await uploadRecording(audioBlob, recorder.mimeType || "audio/webm");
      };

      recorder.start();

      recordingStartRef.current = Date.now();
      setRecordingTime(0);
      setRecording(true);

      recordingTimerRef.current = setInterval(() => {
        const elapsed = Math.floor(
          (Date.now() - recordingStartRef.current) / 1000,
        );

        setRecordingTime(elapsed);

        if (elapsed >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 500);
    } catch (err) {
      releaseMicrophone();

      setRecording(false);

      setError(
        err.name === "NotAllowedError"
          ? "Microphone permission denied. Please allow microphone access."
          : err.message || "Unable to access your microphone.",
      );
    }
  };

  const stopRecording = () => {
    const recorder = mediaRecorderRef.current;

    if (recorder?.state === "recording") {
      setRecording(false);
      stopRecordingTimer();
      recorder.stop();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (recording || transcribing) {
      setError("Please finish voice transcription first.");
      return;
    }

    if (!form.title.trim()) {
      setError("Please enter a goal title.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
        deadline: form.deadline
          ? new Date(`${form.deadline}T23:59:59`).toISOString()
          : null,
      };

      await api.post("/goals", payload);

      navigate("/goals", {
        replace: true,
        state: { message: "Goal created successfully!" },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to create your goal. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-violet-500/60";

  const labelClass =
    "mb-2 block text-sm font-medium text-[var(--text-secondary)]";

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Header */}
      <section>
        <Link
          to="/goals"
          className="mb-6 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] transition hover:text-violet-500"
        >
          <ArrowLeft size={16} />
          Back to goals
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-500/10 p-3">
            <Target size={24} className="text-violet-500" />
          </div>

          <div>
            <div className="mb-1 flex items-center gap-2 text-sm text-violet-500">
              <Sparkles size={14} />
              Make it happen
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Create a Goal
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          Define what you want to achieve. DoNow AI will help you turn your goal
          into actionable steps.
        </p>
      </section>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors sm:p-8"
      >
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
            <AlertCircle size={19} className="mt-0.5 shrink-0 text-red-500" />
            <p className="text-sm text-red-500">{error}</p>
          </div>
        )}

        {/* Goal Title */}
        <div>
          <label htmlFor="title" className={labelClass}>
            Goal title <span className="text-red-500">*</span>
          </label>

          <input
            id="title"
            name="title"
            type="text"
            value={form.title}
            onChange={handleChange}
            placeholder="What do you want to achieve?"
            maxLength={120}
            required
            className={inputClass}
          />

          <p className="mt-2 text-right text-xs text-[var(--text-muted)]">
            {form.title.length}/120
          </p>
        </div>

        {/* Description and Voice Input */}
        <div>
          <label
            htmlFor="description"
            className={`${labelClass} flex items-center gap-2`}
          >
            <FileText size={15} />
            Description
          </label>

          <textarea
            id="description"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Describe what you want to accomplish and why it matters..."
            rows={4}
            maxLength={1000}
            className={`${inputClass} resize-y`}
          />

          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-violet-500/10 p-2">
                <AudioLines size={18} className="text-violet-500" />
              </div>

              <div>
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  Describe your goal with your voice
                </p>

                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Record up to 25 seconds. You can edit the transcript.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              disabled={transcribing || loading}
              className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                recording
                  ? "bg-red-500 text-white hover:bg-red-600"
                  : "bg-violet-600 text-white hover:bg-violet-500"
              }`}
            >
              {recording ? (
                <>
                  <MicOff size={17} />
                  Stop ({recordingTime}s)
                </>
              ) : transcribing ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Transcribing...
                </>
              ) : (
                <>
                  <Mic size={17} />
                  Start recording
                </>
              )}
            </button>
          </div>

          {recording && (
            <div className="mt-3 flex items-center gap-2 text-sm text-red-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Recording... {recordingTime}/{MAX_RECORDING_SECONDS} seconds
            </div>
          )}

          {transcribing && (
            <div className="mt-3 flex items-center gap-2 text-sm text-violet-500">
              <Loader2 size={15} className="animate-spin" />
              Saaras is converting your speech into text...
            </div>
          )}

          {voiceMessage && !transcribing && (
            <div className="mt-3 flex items-center gap-2 text-sm text-green-500">
              <CheckCircle2 size={16} />
              {voiceMessage}
            </div>
          )}

          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Your transcript will be added to the description. Review and edit it
            before creating your goal.
          </p>

          <p className="mt-2 text-right text-xs text-[var(--text-muted)]">
            {form.description.length}/1000
          </p>
        </div>

        {/* Category and Priority */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className={labelClass}>
              Category
            </label>

            <select
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="career">Career</option>
              <option value="personal">Personal</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="priority"
              className={`${labelClass} flex items-center gap-2`}
            >
              <Flag size={15} />
              Priority
            </label>

            <select
              id="priority"
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        {/* Deadline */}
        <div>
          <label
            htmlFor="deadline"
            className={`${labelClass} flex items-center gap-2`}
          >
            <CalendarDays size={15} />
            Deadline
            <span className="text-xs font-normal text-[var(--text-muted)]">
              (Optional)
            </span>
          </label>

          <input
            id="deadline"
            name="deadline"
            type="date"
            value={form.deadline}
            onChange={handleChange}
            min={new Date().toLocaleDateString("en-CA", {
              timeZone: "Asia/Kolkata",
            })}
            className={`${inputClass} [color-scheme:light] dark:[color-scheme:dark]`}
          />

          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Choose when you want to achieve this goal.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-6 sm:flex-row sm:justify-end">
          <Link
            to="/goals"
            className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={loading || recording || transcribing}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Target size={17} />
                Create Goal
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateGoal;
