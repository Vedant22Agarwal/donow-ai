
import React, { useEffect, useRef, useState } from "react";
import { Mic, Paperclip, Send, Square, Loader2 } from "lucide-react";
import api from "../../services/api.js";

const MAX_RECORDING_SECONDS = 25;

const ChatInput = ({ onSend, isLoading, disabled = false }) => {
  const [message, setMessage] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const isBusy = isLoading || isTranscribing || disabled;

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    const recorder = mediaRecorderRef.current;

    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    }

    setIsRecording(false);
  };

  const releaseMicrophone = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);

      const recorder = mediaRecorderRef.current;

      if (recorder && recorder.state !== "inactive") {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        recorder.stop();
      }

      releaseMicrophone();
    };
  }, []);

  const startRecording = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        throw new Error("Voice recording is not supported in this browser.");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
      });

      streamRef.current = stream;
      chunksRef.current = [];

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

        if (!audioBlob.size) return;

        try {
          setIsTranscribing(true);

          const formData = new FormData();
          formData.append("audio", audioBlob, "assistant-recording.webm");

          const response = await api.post("/voice/transcribe", formData, {
            headers: {
              "Content-Type": undefined,
            },
          });

          const transcript = response.data.data.transcript?.trim();

          if (transcript) {
            setMessage((previous) =>
              previous.trim()
                ? `${previous.trim()} ${transcript}`
                : transcript
            );
          }
        } catch (error) {
          console.error("Voice transcription failed:", error);
          alert(
            error.response?.data?.message ||
              "Unable to transcribe your voice. Please try again."
          );
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start();
      setRecordingTime(0);
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setRecordingTime((previous) => {
          if (previous + 1 >= MAX_RECORDING_SECONDS) {
            stopRecording();
            return MAX_RECORDING_SECONDS;
          }

          return previous + 1;
        });
      }, 1000);
    } catch (error) {
      releaseMicrophone();
      console.error("Unable to start recording:", error);
      alert(error.message || "Unable to access your microphone.");
    }
  };

  const handleSend = () => {
    const trimmedMessage = message.trim();

    if (!trimmedMessage || isBusy || isRecording) return;

    onSend(trimmedMessage);
    setMessage("");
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
        {isRecording && (
          <div className="mb-3 flex items-center justify-between rounded-xl bg-red-500/10 px-3 py-2 text-sm">
            <div className="flex items-center gap-2 text-red-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Recording your voice...
            </div>

            <span className="font-medium tabular-nums text-red-500">
              {recordingTime}s / {MAX_RECORDING_SECONDS}s
            </span>
          </div>
        )}

        {isTranscribing && (
          <div className="mb-3 flex items-center gap-2 text-sm text-violet-500">
            <Loader2 size={15} className="animate-spin" />
            Converting your voice to text...
          </div>
        )}

        <div className="flex items-end gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface-secondary)] p-2 transition focus-within:border-violet-500/50">
          <button
            type="button"
            disabled
            title="Attachments coming soon"
            className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--text-muted)] opacity-40 sm:flex"
          >
            <Paperclip size={18} />
          </button>

          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isBusy || isRecording}
            placeholder="Tell DoNow what you want to accomplish..."
            rows={1}
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2 py-2.5 text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] disabled:opacity-60"
          />

          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            disabled={isBusy}
            title={isRecording ? "Stop recording" : "Record voice"}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition disabled:cursor-not-allowed disabled:opacity-40 ${
              isRecording
                ? "bg-red-500 text-white"
                : "text-[var(--text-secondary)] hover:bg-[var(--surface)] hover:text-violet-500"
            }`}
          >
            {isRecording ? <Square size={17} /> : <Mic size={19} />}
          </button>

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

        <p className="mt-2 text-center text-[11px] text-[var(--text-muted)]">
          Enter to send · Shift + Enter for a new line · Voice recording up to 25 seconds
        </p>
      </div>
    </div>
  );
};

export default ChatInput;
