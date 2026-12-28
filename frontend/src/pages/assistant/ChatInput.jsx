import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  Mic2,
  Paperclip,
  Send,
  Square,
  Loader2,
  X,
  AlertCircle,
} from "lucide-react";

import api from "../../services/api.js";
import {
  dictateAudio,
  createDictateJob,
  getDictateJob,
} from "../../services/voiceService.js";

const MAX_RECORDING_SECONDS = 25;
const DICTATE_SYNC_LIMIT_SECONDS = 30;
const DICTATE_POLL_INTERVAL_MS = 5000;

const ChatInput = ({ onSend, isLoading, disabled = false }) => {
  const [message, setMessage] = useState("");
  const [recordingMode, setRecordingMode] = useState(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [transcriptionStatus, setTranscriptionStatus] = useState("");
  const [error, setError] = useState("");

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const pollTimerRef = useRef(null);
  const recordingTimeRef = useRef(0);
  const mountedRef = useRef(true);

  const isRecording = recordingMode !== null;
  const isBusy = isLoading || isTranscribing || disabled;

  const releaseMicrophone = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const clearRecordingTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const clearPollTimer = () => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const stopRecording = () => {
    clearRecordingTimer();

    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }

    setRecordingMode(null);
  };

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      clearRecordingTimer();
      clearPollTimer();

      const recorder = mediaRecorderRef.current;

      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.stop();
      }

      releaseMicrophone();
    };
  }, []);

  const appendTranscript = (transcript) => {
    if (!transcript?.trim()) {
      setError("No speech was recognized. Please try again.");
      return;
    }

    setMessage((previous) =>
      previous.trim()
        ? `${previous.trim()} ${transcript.trim()}`
        : transcript.trim(),
    );

    setError("");
  };

  // Poll an asynchronous Dictate job until it completes or fails.

  const pollDictateJob = async (jobId) => {
    if (!mountedRef.current) return;

    try {
      setTranscriptionStatus("Checking transcription status...");

      const result = await getDictateJob(jobId);

      if (!mountedRef.current) return;

      const jobState = String(result.jobState || "").toLowerCase();

      if (jobState === "completed") {
        const transcript = result.text || result.transcript || "";

        if (!transcript.trim()) {
          throw new Error(
            "Dictate completed but returned an empty transcript.",
          );
        }

        appendTranscript(transcript);
        setTranscriptionStatus("");
        return;
      }

      if (jobState === "failed") {
        throw new Error(
          result.error?.message || "Dictate transcription failed.",
        );
      }

      if (jobState === "accepted" || jobState === "running") {
        setTranscriptionStatus("Transcribing your recording...");

        pollTimerRef.current = setTimeout(() => {
          // Clear the previous timer reference before polling again.
          pollTimerRef.current = null;
          pollDictateJob(jobId);
        }, DICTATE_POLL_INTERVAL_MS);

        return;
      }

      throw new Error(
        `Unexpected Dictate job status: ${result.jobState || "Unknown"}`,
      );
    } catch (error) {
      if (!mountedRef.current) return;

      console.error("Dictate job polling failed:", error);

      setError(
        error.response?.data?.message ||
          error.message ||
          "Unable to retrieve the transcription.",
      );

      setTranscriptionStatus("");
    } finally {
      if (mountedRef.current && !pollTimerRef.current) {
        setIsTranscribing(false);
      }
    }
  };

  const transcribeWithDictate = async (audioBlob, durationSeconds) => {
    const audioFile = new File([audioBlob], "assistant-dictation.webm", {
      type: audioBlob.type || "audio/webm",
    });

    // Short recordings use the synchronous endpoint.
    if (durationSeconds <= DICTATE_SYNC_LIMIT_SECONDS) {
      setTranscriptionStatus("Transcribing your recording...");

      const result = await dictateAudio({
        audio: audioFile,
      });

      return result.text || result.transcript || "";
    }

    // Longer recordings use the asynchronous job endpoint.
    setTranscriptionStatus("Uploading your recording...");

    const job = await createDictateJob({
      audio: audioFile,
    });

    if (!job.jobId) {
      throw new Error("Dictate did not return a transcription job ID.");
    }

    setTranscriptionStatus("Transcribing your recording...");

    await pollDictateJob(job.jobId);

    return null;
  };

  const startRecording = async (mode) => {
    try {
      setError("");
      setTranscriptionStatus("");

      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error("Voice recording is not supported in this browser.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      if (!mountedRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      streamRef.current = stream;
      chunksRef.current = [];
      recordingTimeRef.current = 0;

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        releaseMicrophone();

        const audioBlob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });

        chunksRef.current = [];

        if (!mountedRef.current) return;

        if (!audioBlob.size) {
          setError("No audio was recorded. Please try again.");
          return;
        }

        try {
          setIsTranscribing(true);
          setError("");
          setTranscriptionStatus("Preparing your recording...");

          const durationSeconds = recordingTimeRef.current;

          if (mode === "saaras") {
            setTranscriptionStatus("Transcribing with Saaras...");

            const formData = new FormData();

            formData.append("audio", audioBlob, "assistant-recording.webm");

            const response = await api.post("/voice/transcribe", formData, {
              headers: {
                "Content-Type": undefined,
              },
            });

            if (!mountedRef.current) return;

            appendTranscript(response.data.data.transcript);
            setTranscriptionStatus("");
          } else if (mode === "dictate") {
            const transcript = await transcribeWithDictate(
              audioBlob,
              durationSeconds,
            );

            if (!mountedRef.current) return;

            // Async transcription is handled by pollDictateJob.
            if (transcript !== null) {
              appendTranscript(transcript);
              setTranscriptionStatus("");
            }
          }
        } catch (error) {
          if (!mountedRef.current) return;

          console.error("Voice transcription failed:", error);

          setError(
            error.response?.data?.message ||
              error.message ||
              "Unable to transcribe your voice. Please try again.",
          );

          setTranscriptionStatus("");
        } finally {
          if (mountedRef.current) {
            // For async jobs, polling owns the loading state.
            if (!pollTimerRef.current) {
              setIsTranscribing(false);
            }
          }
        }
      };

      recorder.start();

      setRecordingTime(0);
      setRecordingMode(mode);

      timerRef.current = setInterval(() => {
        recordingTimeRef.current += 1;

        if (!mountedRef.current) return;

        setRecordingTime(recordingTimeRef.current);

        if (
          mode === "saaras" &&
          recordingTimeRef.current >= MAX_RECORDING_SECONDS
        ) {
          stopRecording();
        }
      }, 1000);
    } catch (error) {
      releaseMicrophone();

      console.error("Unable to start recording:", error);

      setError(error.message || "Unable to access your microphone.");
    }
  };

  const handleSend = () => {
    const trimmedMessage = message.trim();

    if (!trimmedMessage || isBusy || isRecording) return;

    onSend(trimmedMessage);
    setMessage("");
    setError("");
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
      <div className="mx-auto max-w-4xl">
        {/* Inline error */}
        {error && (
          <div className="mb-3 flex items-start justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-3 py-2.5 text-sm text-red-500">
            <div className="flex items-start gap-2">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>

            <button
              type="button"
              onClick={() => setError("")}
              className="shrink-0 opacity-70 transition hover:opacity-100"
              title="Dismiss error"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Recording status */}
        {isRecording && (
          <div className="mb-3 flex items-center justify-between rounded-xl bg-red-500/10 px-3 py-2 text-sm">
            <div className="flex items-center gap-2 text-red-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Recording with {recordingMode === "saaras" ? "Saaras" : "Dictate"}
            </div>

            {recordingMode === "saaras" ? (
              <span className="font-medium tabular-nums text-red-500">
                {recordingTime}s / {MAX_RECORDING_SECONDS}s
              </span>
            ) : (
              <span className="font-medium tabular-nums text-red-500">
                {recordingTime}s
              </span>
            )}
          </div>
        )}

        {/* Transcription status */}
        {isTranscribing && (
          <div className="mb-3 flex items-center gap-2 text-sm text-violet-500">
            <Loader2 size={15} className="animate-spin" />
            {transcriptionStatus || "Converting your voice to text..."}
          </div>
        )}

        <div className="flex items-end gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-2 transition focus-within:border-violet-500/50">
          {/* Attachments */}
          <button
            type="button"
            disabled
            title="Attachments coming soon"
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] opacity-40 sm:flex"
          >
            <Paperclip size={18} />
          </button>

          {/* Message input */}
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isBusy || isRecording}
            placeholder="Tell DoNow what you want to accomplish..."
            rows={1}
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] disabled:opacity-60"
          />

          {/* Saaras */}
          <button
            type="button"
            onClick={() =>
              recordingMode === "saaras"
                ? stopRecording()
                : startRecording("saaras")
            }
            disabled={isBusy || (isRecording && recordingMode !== "saaras")}
            title={
              recordingMode === "saaras"
                ? "Stop Saaras recording"
                : "Record with Saaras"
            }
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40 ${
              recordingMode === "saaras"
                ? "bg-red-500 text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-violet-500"
            }`}
          >
            {recordingMode === "saaras" ? (
              <Square size={17} />
            ) : (
              <Mic size={19} />
            )}
          </button>

          {/* Dictate */}
          <button
            type="button"
            onClick={() =>
              recordingMode === "dictate"
                ? stopRecording()
                : startRecording("dictate")
            }
            disabled={isBusy || (isRecording && recordingMode !== "dictate")}
            title={
              recordingMode === "dictate"
                ? "Stop Dictate recording"
                : "Record with Sarvam Dictate"
            }
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40 ${
              recordingMode === "dictate"
                ? "bg-red-500 text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-emerald-500"
            }`}
          >
            {recordingMode === "dictate" ? (
              <Square size={17} />
            ) : (
              <Mic2 size={19} />
            )}
          </button>

          {/* Send */}
          <button
            type="button"
            onClick={handleSend}
            disabled={!message.trim() || isBusy || isRecording}
            title="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600 text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isLoading ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChatInput;
