import { useCallback, useEffect, useRef, useState } from "react";
import {
  Mic,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Volume2,
  Trash2,
  Play,
  Download,
  X,
} from "lucide-react";

import {
  createClonedVoice,
  getClonedVoices,
  generateClonedSpeech,
  deleteClonedVoice,
} from "../../../services/contentStudioService.js";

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

function VoiceCloningSection() {
  const voiceFileInputRef = useRef(null);

  const [voiceFile, setVoiceFile] = useState(null);
  const [voiceName, setVoiceName] = useState("");
  const [voiceLanguage, setVoiceLanguage] = useState("en-IN");
  const [voiceStyle, setVoiceStyle] = useState("conversational");
  const [voiceGender, setVoiceGender] = useState("male");
  const [voiceConsent, setVoiceConsent] = useState(false);

  const [creatingVoice, setCreatingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [voiceSuccess, setVoiceSuccess] = useState("");

  const [clonedVoices, setClonedVoices] = useState([]);
  const [loadingVoices, setLoadingVoices] = useState(true);
  const [refreshingVoices, setRefreshingVoices] = useState(false);

  const [deletingVoiceId, setDeletingVoiceId] = useState(null);
  const [voicePendingDeletion, setVoicePendingDeletion] = useState(null);

  const [generatingVoiceId, setGeneratingVoiceId] = useState(null);
  const [speechTextByVoice, setSpeechTextByVoice] = useState({});

  const [generatedAudio, setGeneratedAudio] = useState(null);
  const [generatedAudioUrl, setGeneratedAudioUrl] = useState("");

  useEffect(() => {
    if (!voiceError && !voiceSuccess) return;

    const timeoutId = setTimeout(() => {
      setVoiceError("");
      setVoiceSuccess("");
    }, 12000);

    return () => clearTimeout(timeoutId);
  }, [voiceError, voiceSuccess]);

  // Create and clean up the generated audio URL.
  useEffect(() => {
    if (!generatedAudio) {
      setGeneratedAudioUrl("");
      return undefined;
    }

    const url = URL.createObjectURL(generatedAudio);
    setGeneratedAudioUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [generatedAudio]);

  // Load saved voices.
  const loadClonedVoices = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) {
        setRefreshingVoices(true);
      } else {
        setLoadingVoices(true);
      }

      setVoiceError("");

      const response = await getClonedVoices();

      // Handle different API response structures.
      const payload =
        response?.data?.data ??
        response?.data?.voices ??
        response?.data ??
        response?.voices ??
        response;

      const voiceList = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.voices)
          ? payload.voices
          : Array.isArray(payload?.data)
            ? payload.data
            : [];

      setClonedVoices(voiceList);
    } catch (err) {
      console.error("Failed to load cloned voices:", err);

      setVoiceError(
        err.response?.data?.message || "Unable to load your cloned voices.",
      );
    } finally {
      setLoadingVoices(false);
      setRefreshingVoices(false);
    }
  }, []);

  useEffect(() => {
    loadClonedVoices();
  }, [loadClonedVoices]);

  // Validate reference audio.
  const handleVoiceFile = (selectedFile) => {
    setVoiceError("");
    setVoiceSuccess("");

    if (!selectedFile) {
      setVoiceFile(null);
      return;
    }

    const isAudio =
      selectedFile.type?.startsWith("audio/") ||
      /\.(wav|mp3|mpeg|m4a|aac|ogg|flac|webm)$/i.test(selectedFile.name || "");

    if (!isAudio) {
      setVoiceFile(null);
      setVoiceError(
        "Please upload an audio file (WAV, MP3, M4A, AAC, OGG or FLAC).",
      );

      if (voiceFileInputRef.current) {
        voiceFileInputRef.current.value = "";
      }
      return;
    }

    if (selectedFile.size > 50 * 1024 * 1024) {
      setVoiceFile(null);
      setVoiceError("Reference audio must not exceed 50 MB.");

      if (voiceFileInputRef.current) {
        voiceFileInputRef.current.value = "";
      }
      return;
    }

    setVoiceFile(selectedFile);
  };

  // Create a cloned voice.
  const handleCreateVoice = async (event) => {
    event.preventDefault();

    setVoiceError("");
    setVoiceSuccess("");

    const selectedReferenceAudio =
      voiceFile || voiceFileInputRef.current?.files?.[0] || null;

    if (!selectedReferenceAudio) {
      setVoiceError("Please select a reference audio file.");
      return;
    }

    const isAudio =
      selectedReferenceAudio.type?.startsWith("audio/") ||
      /\.(wav|mp3|mpeg|m4a|aac|ogg|flac|webm)$/i.test(
        selectedReferenceAudio.name || "",
      );

    if (!isAudio) {
      setVoiceError("Please upload a supported audio file.");
      return;
    }

    if (selectedReferenceAudio.size > 50 * 1024 * 1024) {
      setVoiceError("Reference audio must not exceed 50 MB.");
      return;
    }

    if (!voiceConsent) {
      setVoiceError(
        "Please confirm that you have permission to clone this voice.",
      );
      return;
    }

    if (!voiceName.trim()) {
      setVoiceError("Please enter a name for this voice.");
      return;
    }

    try {
      setCreatingVoice(true);

      const response = await createClonedVoice({
        referenceAudio: selectedReferenceAudio,
        name: voiceName.trim(),
        language: voiceLanguage,
        style: voiceStyle || undefined,
        gender: voiceGender || undefined,
        consentGiven: voiceConsent,
      });

      setVoiceSuccess(response?.message || "Voice cloned successfully.");

      setVoiceFile(null);
      setVoiceName("");
      setVoiceConsent(false);

      if (voiceFileInputRef.current) {
        voiceFileInputRef.current.value = "";
      }

      await loadClonedVoices(true);
    } catch (err) {
      console.error("Voice cloning failed:", err);

      setVoiceError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          err.message ||
          "Unable to clone this voice. Please try again.",
      );
    } finally {
      setCreatingVoice(false);
    }
  };

  // Generate speech using a saved voice.
  const handleGenerateSpeech = async (voice) => {
    const text = (speechTextByVoice[voice.voiceId] || "").trim();

    setVoiceError("");
    setVoiceSuccess("");

    if (!text) {
      setVoiceError("Enter the text you want your cloned voice to speak.");
      return;
    }

    if (text.length > 1000) {
      setVoiceError("Speech text cannot exceed 1000 characters.");
      return;
    }

    try {
      setGeneratingVoiceId(voice.voiceId);
      setGeneratedAudio(null);

      const audioBlob = await generateClonedSpeech({
        voiceId: voice.voiceId,
        text,
        languageCode: voice.language,
        outputAudioCodec: "mp3",
      });

      const playableBlob = audioBlob.type
        ? audioBlob
        : new Blob([audioBlob], { type: "audio/mpeg" });

      setGeneratedAudio(playableBlob);
      setVoiceSuccess(`Speech generated using ${voice.name}.`);
    } catch (err) {
      console.error("Speech generation failed:", err);

      setVoiceError(
        err.response?.data?.message ||
          err.message ||
          "Unable to generate speech. Please try again.",
      );
    } finally {
      setGeneratingVoiceId(null);
    }
  };

  // Open custom delete confirmation.
  const handleDeleteVoice = (voice) => {
    setVoiceError("");
    setVoiceSuccess("");
    setVoicePendingDeletion(voice);
  };

  // Permanently delete the selected voice.
  const confirmDeleteVoice = async () => {
    if (!voicePendingDeletion) return;

    const voiceToDelete = voicePendingDeletion;

    setVoiceError("");
    setVoiceSuccess("");

    try {
      setDeletingVoiceId(voiceToDelete.voiceId);

      await deleteClonedVoice(voiceToDelete.voiceId);

      setClonedVoices((previous) =>
        previous.filter((item) => item.voiceId !== voiceToDelete.voiceId),
      );

      setVoiceSuccess("Cloned voice deleted successfully.");
      setVoicePendingDeletion(null);
      setGeneratedAudio(null);
    } catch (err) {
      console.error("Voice deletion failed:", err);

      setVoiceError(
        err.response?.data?.message ||
          err.message ||
          "Unable to delete this voice. Please try again.",
      );
    } finally {
      setDeletingVoiceId(null);
    }
  };

  return (
    <section className="space-y-6 border-t border-[var(--border)] pt-8">
      <div>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-violet-500">
          <Mic size={16} />
          Sarvam AI Voice Cloning
        </div>

        <h2 className="text-xl font-bold sm:text-2xl">
          Create and use your cloned voice
        </h2>

        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          Save a voice from reference audio, then generate speech from text
          using that voice. Only upload audio you own or have explicit
          permission to use.
        </p>
      </div>

      <form
        onSubmit={handleCreateVoice}
        className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7"
      >
        <div>
          <h3 className="font-semibold">Create a cloned voice</h3>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            Upload a clear reference recording. Maximum file size: 50 MB.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-2 block text-sm font-medium">
              Reference audio
            </label>

            <input
              ref={voiceFileInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.aac,.ogg,.flac"
              onChange={(event) =>
                handleVoiceFile(event.target.files?.[0] || null)
              }
              className="block w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-violet-500/10 file:px-3 file:py-2 file:font-medium file:text-violet-500"
            />

            {voiceFile && (
              <p className="mt-2 break-all text-xs text-[var(--text-secondary)]">
                Selected: {voiceFile.name}
              </p>
            )}
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">Voice name</label>

            <input
              type="text"
              value={voiceName}
              onChange={(event) => setVoiceName(event.target.value)}
              maxLength={80}
              placeholder="e.g. My Voice"
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Reference audio language
            </label>

            <select
              value={voiceLanguage}
              onChange={(event) => setVoiceLanguage(event.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
            >
              {LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.name} ({language.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Voice style
            </label>

            <select
              value={voiceStyle}
              onChange={(event) => setVoiceStyle(event.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
            >
              <option value="conversational">Conversational</option>
              <option value="">Default</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium">
              Voice gender
            </label>

            <select
              value={voiceGender}
              onChange={(event) => setVoiceGender(event.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm outline-none focus:border-violet-500"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="">Not specified</option>
            </select>
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 text-sm">
          <input
            type="checkbox"
            checked={voiceConsent}
            onChange={(event) => setVoiceConsent(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-violet-600"
          />

          <span>
            I confirm that this is my voice or I have explicit permission from
            the speaker to create and use this voice clone.
          </span>
        </label>

        <button
          type="submit"
          disabled={creatingVoice || !voiceConsent}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {creatingVoice ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Creating voice...
            </>
          ) : (
            <>
              <Mic size={18} />
              Create cloned voice
            </>
          )}
        </button>
      </form>

      {(voiceError || voiceSuccess) && (
        <div
          role={voiceError ? "alert" : "status"}
          className={`flex items-start gap-2 rounded-xl border p-4 text-sm ${
            voiceError
              ? "border-red-500/30 bg-red-500/10 text-red-500"
              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-500"
          }`}
        >
          {voiceError ? (
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
          ) : (
            <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          )}

          <span className="break-words">{voiceError || voiceSuccess}</span>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">My cloned voices</h3>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Generate speech or manage your saved voices.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadClonedVoices(true)}
            disabled={refreshingVoices || loadingVoices}
            className="flex items-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2 text-sm transition hover:border-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={15}
              className={
                refreshingVoices || loadingVoices ? "animate-spin" : ""
              }
            />

            {refreshingVoices ? "Refreshing..." : "Refresh voices"}
          </button>
        </div>

        {loadingVoices ? (
          <div className="flex items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-8">
            <Loader2 size={21} className="animate-spin text-violet-500" />
            <span className="ml-3 text-sm text-[var(--text-secondary)]">
              Loading cloned voices...
            </span>
          </div>
        ) : clonedVoices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center">
            <Volume2
              size={30}
              className="mx-auto mb-3 text-[var(--text-muted)]"
            />
            <p className="font-medium">No cloned voices yet</p>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Create your first voice using the form above.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {clonedVoices.map((voice) => (
              <article
                key={voice.voiceId}
                className="min-w-0 space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="truncate font-semibold">{voice.name}</h4>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {voice.language} · {voice.status}
                    </p>
                    <p className="mt-1 break-all text-[11px] text-[var(--text-muted)]">
                      Voice ID: {voice.voiceId}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteVoice(voice)}
                    disabled={deletingVoiceId === voice.voiceId}
                    aria-label={`Delete ${voice.name}`}
                    title="Delete voice"
                    className="shrink-0 rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
                  >
                    {deletingVoiceId === voice.voiceId ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Trash2 size={17} />
                    )}
                  </button>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Text to speak
                  </label>

                  <textarea
                    value={speechTextByVoice[voice.voiceId] || ""}
                    onChange={(event) =>
                      setSpeechTextByVoice((previous) => ({
                        ...previous,
                        [voice.voiceId]: event.target.value,
                      }))
                    }
                    maxLength={1000}
                    rows={3}
                    placeholder="Type up to 1000 characters..."
                    className="w-full resize-y rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-3 py-3 text-sm outline-none focus:border-violet-500"
                  />

                  <p className="mt-1 text-right text-xs text-[var(--text-muted)]">
                    {(speechTextByVoice[voice.voiceId] || "").length}/1000
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleGenerateSpeech(voice)}
                  disabled={generatingVoiceId === voice.voiceId}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {generatingVoiceId === voice.voiceId ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Generating audio...
                    </>
                  ) : (
                    <>
                      <Play size={16} />
                      Generate speech
                    </>
                  )}
                </button>
              </article>
            ))}
          </div>
        )}
      </div>

      {generatedAudioUrl && (
        <div className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-5">
          <h3 className="mb-3 flex items-center gap-2 font-semibold">
            <Volume2 size={18} className="text-violet-500" />
            Generated speech
          </h3>

          <audio
            controls
            preload="metadata"
            src={generatedAudioUrl}
            className="w-full"
          />

          <a
            href={generatedAudioUrl}
            download="donow-cloned-voice.mp3"
            className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-semibold text-violet-500 hover:border-violet-500"
          >
            <Download size={16} />
            Download MP3
          </a>
        </div>
      )}

      {/* Custom permanent-delete confirmation modal */}
      {voicePendingDeletion && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deletingVoiceId) {
              setVoicePendingDeletion(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-voice-title"
            aria-describedby="delete-voice-description"
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
                  <Trash2 size={21} />
                </div>

                <div>
                  <h3 id="delete-voice-title" className="font-semibold">
                    Delete cloned voice?
                  </h3>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">
                    This action cannot be undone.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setVoicePendingDeletion(null)}
                disabled={Boolean(deletingVoiceId)}
                aria-label="Close delete confirmation"
                className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <p
              id="delete-voice-description"
              className="mt-5 text-sm leading-relaxed text-[var(--text-secondary)]"
            >
              Are you sure you want to delete{" "}
              <span className="font-semibold text-[var(--text-primary)]">
                &quot;{voicePendingDeletion.name}&quot;
              </span>
              ? The cloned voice will be removed from your account and Sarvam.
            </p>

            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setVoicePendingDeletion(null)}
                disabled={Boolean(deletingVoiceId)}
                className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-semibold transition hover:border-violet-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={confirmDeleteVoice}
                disabled={Boolean(deletingVoiceId)}
                className="flex items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingVoiceId ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete voice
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

export default VoiceCloningSection;
