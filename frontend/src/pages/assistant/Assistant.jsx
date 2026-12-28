import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  Menu,
  X,
  Plus,
  Sparkles,
  AlertCircle,
  Loader2,
} from "lucide-react";

import ChatMessage from "./ChatMessage.jsx";
import ChatInput from "./ChatInput.jsx";
import ConversationSidebar from "./ConversationSidebar.jsx";

import {
  sendAssistantMessage,
  getAssistantConversations,
  getAssistantConversation,
  deleteAssistantConversation,
  updateAssistantMessageContent,
} from "../../services/assistantService.js";

import {
  synthesizeSpeech,
  translateText,
} from "../../services/voiceService.js";

import { playBase64Audio, stopAudio } from "../../utils/audio.js";
import { getTasks, updateTask } from "../../services/taskService.js";

const MAX_TRANSLATION_CHARS = 900;

// Keep recommendation cards in sync with the authoritative task records.
const extractTasks = (response) => {
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.tasks)) return response.tasks;
  if (Array.isArray(response?.data?.tasks)) return response.data.tasks;
  if (Array.isArray(response?.data)) return response.data;
  return [];
};

const hydrateMessagesWithTaskStatuses = (conversationMessages, tasks) => {
  const taskById = new Map(
    tasks
      .filter((task) => task?._id || task?.id)
      .map((task) => [String(task._id || task.id), task]),
  );

  const syncRecommendedTask = (recommendedTask) => {
    if (!recommendedTask) return recommendedTask;

    const taskId = recommendedTask.id || recommendedTask._id;
    if (!taskId) return recommendedTask;

    const latestTask = taskById.get(String(taskId));
    if (!latestTask) return recommendedTask;

    return {
      ...recommendedTask,
      status: latestTask.status || recommendedTask.status,
      actualDuration: latestTask.actualDuration ?? recommendedTask.actualDuration,
      completedAt: latestTask.completedAt ?? recommendedTask.completedAt,
    };
  };

  return conversationMessages.map((message) => {
    const decision = message?.decision;
    if (!decision) return message;

    const taskEvaluation = decision.taskEvaluation;
    const decisionData = decision.decision;

    const updatedEvaluationTask = syncRecommendedTask(
      taskEvaluation?.recommendedTask,
    );
    const updatedDecisionTask = syncRecommendedTask(
      decisionData?.recommendedTask,
    );

    if (
      updatedEvaluationTask === taskEvaluation?.recommendedTask &&
      updatedDecisionTask === decisionData?.recommendedTask
    ) {
      return message;
    }

    return {
      ...message,
      decision: {
        ...decision,
        taskEvaluation: taskEvaluation
          ? { ...taskEvaluation, recommendedTask: updatedEvaluationTask }
          : taskEvaluation,
        decision: decisionData
          ? { ...decisionData, recommendedTask: updatedDecisionTask }
          : decisionData,
      },
    };
  });
};

const SUPPORTED_LANGUAGES = [
  { code: "auto", label: "Auto-detect" },
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "हिन्दी" },
  { code: "bn-IN", label: "বাংলা" },
  { code: "gu-IN", label: "ગુજરાતી" },
  { code: "kn-IN", label: "ಕನ್ನಡ" },
  { code: "ml-IN", label: "മലയാളം" },
  { code: "mr-IN", label: "मराठी" },
  { code: "od-IN", label: "ଓଡ଼ିଆ" },
  { code: "pa-IN", label: "ਪੰਜਾਬੀ" },
  { code: "ta-IN", label: "தமிழ்" },
  { code: "te-IN", label: "తెలుగు" },
];

const splitTextIntoChunks = (text, maxLength = MAX_TRANSLATION_CHARS) => {
  const characters = Array.from(text);
  const chunks = [];
  let start = 0;

  while (start < characters.length) {
    let end = Math.min(start + maxLength, characters.length);

    if (end < characters.length) {
      let boundary = -1;

      for (let i = end - 1; i > start + Math.floor(maxLength * 0.5); i--) {
        if (/[.!?।\n]/u.test(characters[i])) {
          boundary = i + 1;
          break;
        }
      }

      if (boundary === -1) {
        for (let i = end - 1; i > start; i--) {
          if (/\s/u.test(characters[i])) {
            boundary = i + 1;
            break;
          }
        }
      }

      if (boundary !== -1) end = boundary;
    }

    chunks.push(characters.slice(start, end).join(""));
    start = end;
  }

  return chunks;
};

const translateLongText = async ({
  input,
  sourceLanguage = "auto",
  targetLanguage,
}) => {
  if (!input?.trim()) {
    throw new Error("Text to translate cannot be empty.");
  }

  const chunks = splitTextIntoChunks(input);
  const translatedChunks = [];
  let detectedLanguage = sourceLanguage;

  for (let i = 0; i < chunks.length; i++) {
    const result = await translateText({
      input: chunks[i],
      sourceLanguage: i === 0 ? sourceLanguage : detectedLanguage,
      targetLanguage,
      mode: "formal",
      outputScript: "fully-native",
    });

    if (!result?.translatedText?.trim()) {
      throw new Error(`Translation failed for segment ${i + 1}.`);
    }

    translatedChunks.push(result.translatedText);

    if (i === 0 && result.sourceLanguage) {
      detectedLanguage = result.sourceLanguage;
    }
  }

  return {
    translatedText: translatedChunks.join(""),
    sourceLanguage: detectedLanguage,
    targetLanguage,
  };
};

const translateMarkdown = async ({ input, sourceLanguage, targetLanguage }) => {
  const lines = input.split("\n");
  const translatedLines = [];
  let insideCodeBlock = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (/^```/.test(trimmed) || /^~~~/.test(trimmed)) {
      insideCodeBlock = !insideCodeBlock;
      translatedLines.push(line);
      continue;
    }

    if (
      insideCodeBlock ||
      !trimmed ||
      /^([-*_]\s*){3,}$/.test(trimmed) ||
      /^\|?[\s:|-]+\|?$/.test(trimmed)
    ) {
      translatedLines.push(line);
      continue;
    }

    const prefixMatch = line.match(
      /^(\s*(?:(?:#{1,6}\s+)|(?:>\s*)+|(?:[-*+]\s+)|(?:\d+[.)]\s+))*)/,
    );

    const prefix = prefixMatch?.[0] || "";
    const content = line.slice(prefix.length);

    if (!content.trim()) {
      translatedLines.push(line);
      continue;
    }

    const translated = await translateLongText({
      input: content,
      sourceLanguage,
      targetLanguage,
    });

    translatedLines.push(prefix + translated.translatedText);
  }

  return translatedLines.join("\n");
};

const cleanTextForSpeech = (text) => {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/\*\*(.*?)\*\*/gs, "$1")
    .replace(/__(.*?)__/gs, "$1")
    .replace(/(?<!\*)\*([^*\n]+)\*/g, "$1")
    .replace(/(?<!_)_([^_\n]+)_(?!_)/g, "$1")
    .replace(/~~(.*?)~~/gs, "$1")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^\s*([-*_]){3,}\s*$/gm, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\n{2,}/g, ". ")
    .trim();
};

const Assistant = () => {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);

  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);

  const [startingTaskId, setStartingTaskId] = useState(null);

  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [preferredLanguage, setPreferredLanguage] = useState(() => {
    const savedLanguage = localStorage.getItem("donow_preferred_language");

    return SUPPORTED_LANGUAGES.some(
      (language) => language.code === savedLanguage,
    )
      ? savedLanguage
      : "auto";
  });

  const messagesContainerRef = useRef(null);
  const requestIdRef = useRef(0);
  const audioRequestIdRef = useRef(0);

  const scrollToBottom = useCallback(() => {
    const container = messagesContainerRef.current;

    if (container) {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSending, scrollToBottom]);

  useEffect(() => {
    localStorage.setItem("donow_preferred_language", preferredLanguage);
  }, [preferredLanguage]);

  const handleStopAudio = () => {
    audioRequestIdRef.current += 1;
    stopAudio();
    setSpeakingMessageId(null);
  };

  const loadConversations = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setIsLoadingConversations(true);

      const data = await getAssistantConversations();
      setConversations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Unable to load conversations:", err);

      if (!silent) {
        setError(
          err.response?.data?.message || "Unable to load conversations.",
        );
      }
    } finally {
      if (!silent) setIsLoadingConversations(false);
    }
  }, []);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    return () => {
      audioRequestIdRef.current += 1;
      stopAudio();
    };
  }, []);

  const handleNewConversation = () => {
    requestIdRef.current += 1;
    handleStopAudio();

    setActiveConversationId(null);
    setMessages([]);
    setError("");
    setIsSending(false);
    setIsLoadingMessages(false);
    setStartingTaskId(null);
    setSidebarOpen(false);
  };

  const handleSelectConversation = async (conversationId) => {
    if (conversationId === activeConversationId) {
      setSidebarOpen(false);
      return;
    }

    const requestId = ++requestIdRef.current;

    handleStopAudio();

    setActiveConversationId(conversationId);
    setMessages([]);
    setError("");
    setIsSending(false);
    setIsLoadingMessages(true);
    setStartingTaskId(null);
    setSidebarOpen(false);

    try {
      // Load the conversation and current task records together. The task API
      // is the source of truth for status; saved assistant messages can contain
      // an older recommendation snapshot.
      const [data, tasksResponse] = await Promise.all([
        getAssistantConversation(conversationId),
        getTasks().catch((taskError) => {
          // A task-sync failure should not prevent the chat history from opening.
          console.error("Unable to refresh task statuses:", taskError);
          return [];
        }),
      ]);

      if (requestId !== requestIdRef.current) return;

      const conversationMessages = Array.isArray(data?.messages)
        ? data.messages
        : [];
      const latestTasks = extractTasks(tasksResponse);

      setMessages(
        hydrateMessagesWithTaskStatuses(conversationMessages, latestTasks),
      );
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      console.error("Unable to load conversation:", err);

      setError(
        err.response?.data?.message || "Unable to open this conversation.",
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoadingMessages(false);
      }
    }
  };

  const handleSendMessage = async (message) => {
    const trimmedMessage = message.trim();

    if (!trimmedMessage || isSending) return;

    const requestId = requestIdRef.current;
    const previousConversationId = activeConversationId;
    const selectedLanguage = preferredLanguage;

    setError("");
    setIsSending(true);

    const optimisticMessage = {
      _id: `temp-${Date.now()}`,
      role: "user",
      content: trimmedMessage,
      createdAt: new Date().toISOString(),
    };

    setMessages((previous) => [...previous, optimisticMessage]);

    let messagePersisted = false;

    try {
      // STEP 1: Translate user input into English.
      let englishMessage = trimmedMessage;
      let detectedLanguage = "en-IN";

      try {
        const inputTranslation = await translateLongText({
          input: trimmedMessage,
          sourceLanguage: "auto",
          targetLanguage: "en-IN",
        });

        if (requestId !== requestIdRef.current) return;

        detectedLanguage = inputTranslation.sourceLanguage || "en-IN";

        englishMessage =
          detectedLanguage === "en-IN"
            ? trimmedMessage
            : inputTranslation.translatedText;
      } catch (translationError) {
        if (requestId !== requestIdRef.current) return;

        console.error(
          "Input translation failed. Sending original message:",
          translationError,
        );
      }

      if (!englishMessage?.trim()) {
        englishMessage = trimmedMessage;
      }

      // STEP 2: Generate assistant response.
      const data = await sendAssistantMessage({
        conversationId: previousConversationId,
        message: englishMessage,
        originalMessage: trimmedMessage,
        language:
          selectedLanguage === "auto" ? detectedLanguage : selectedLanguage,
      });

      if (requestId !== requestIdRef.current) return;

      if (!data?.reply?.trim()) {
        throw new Error("The Assistant returned an empty response.");
      }

      messagePersisted = true;

      console.log("Assistant response:", {
        responseType: data.responseType,
        decision: data.decision,
      });

      const savedUserMessage = data.userMessage || {
        ...optimisticMessage,
        _id: data.userMessageId || optimisticMessage._id,
        content: trimmedMessage,
        language: detectedLanguage,
      };

      const responseLanguage =
        selectedLanguage === "auto" ? detectedLanguage : selectedLanguage;

      let finalReply = data.reply;

      // STEP 3: Translate assistant response.
      if (responseLanguage !== "en-IN") {
        try {
          finalReply = await translateMarkdown({
            input: data.reply,
            sourceLanguage: "en-IN",
            targetLanguage: responseLanguage,
          });
        } catch (translationError) {
          console.error(
            "Assistant response translation failed:",
            translationError,
          );

          setError(
            "Response generated, but translation failed. Showing the original response.",
          );

          finalReply = data.reply;
        }
      }

      if (requestId !== requestIdRef.current) return;

      const assistantMessageId =
        data.assistantMessageId || data.assistantMessage?._id;

      // STEP 4: Persist translated content.
      if (assistantMessageId && finalReply !== data.reply) {
        try {
          await updateAssistantMessageContent({
            conversationId: data.conversationId,
            messageId: assistantMessageId,
            content: finalReply,
            language: responseLanguage,
          });
        } catch (persistenceError) {
          console.error(
            "Unable to persist translated response:",
            persistenceError,
          );

          setError(
            "Your response was generated, but its translated version could not be saved. The conversation may show the original language when reopened.",
          );
        }
      }

      if (requestId !== requestIdRef.current) return;

      // STEP 5: Build assistant message with structured decision.
      const assistantMessage = {
        ...(data.assistantMessage || {}),
        _id: assistantMessageId || `assistant-${Date.now()}`,
        role: "assistant",
        content: finalReply,
        language: responseLanguage,
        responseType: data.responseType || "conversation",
        decision: data.decision || null,
        createdAt: data.assistantMessage?.createdAt || new Date().toISOString(),
      };

      console.log("Structured assistant message:", assistantMessage);

      setActiveConversationId(data.conversationId);

      setMessages((previous) => [
        ...previous.map((item) =>
          item._id === optimisticMessage._id ? savedUserMessage : item,
        ),
        assistantMessage,
      ]);

      loadConversations({ silent: true });
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      console.error("Assistant message failed:", err);

      if (!messagePersisted) {
        setMessages((previous) =>
          previous.filter((item) => item._id !== optimisticMessage._id),
        );
      }

      setError(
        err.response?.data?.message ||
          err.message ||
          "Something went wrong. Please try again.",
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsSending(false);
      }
    }
  };

  const handleStartTask = async (taskId) => {
    try {
      setStartingTaskId(taskId);
      setError("");

      const response = await updateTask(taskId, {
        status: "in_progress",
      });

      if (!response.success) {
        throw new Error(response.message || "Failed to start task");
      }

      setMessages((prevMessages) =>
        prevMessages.map((message) => {
          const decision = message.decision;

          if (!decision) return message;

          const taskEvaluation = decision.taskEvaluation;
          const decisionData = decision.decision;

          const evaluationTask = taskEvaluation?.recommendedTask;
          const decisionTask = decisionData?.recommendedTask;

          const matchesTask =
            evaluationTask?.id === taskId ||
            evaluationTask?._id === taskId ||
            decisionTask?.id === taskId ||
            decisionTask?._id === taskId;

          if (!matchesTask) return message;

          return {
            ...message,
            decision: {
              ...decision,

              taskEvaluation: taskEvaluation
                ? {
                    ...taskEvaluation,
                    recommendedTask: evaluationTask
                      ? {
                          ...evaluationTask,
                          status: "in_progress",
                        }
                      : evaluationTask,
                  }
                : taskEvaluation,

              decision: decisionData
                ? {
                    ...decisionData,
                    recommendedTask: decisionTask
                      ? {
                          ...decisionTask,
                          status: "in_progress",
                        }
                      : decisionTask,
                  }
                : decisionData,
            },
          };
        }),
      );
    } catch (error) {
      console.error("Start task error:", error);

      setError(
        error.response?.data?.message ||
          error.message ||
          "Unable to start task.",
      );
    } finally {
      setStartingTaskId(null);
    }
  };

  const handlePlayAudio = async (text, messageId) => {
    const requestId = ++audioRequestIdRef.current;

    stopAudio();
    setSpeakingMessageId(messageId);

    try {
      const message = messages.find((item) => item._id === messageId);

      const languageCode = message?.language || "en-IN";
      const speechText = cleanTextForSpeech(text);

      if (!speechText.trim()) {
        throw new Error("No readable text available for speech.");
      }

      const audioData = await synthesizeSpeech({
        text: speechText,
        languageCode,
      });

      if (requestId !== audioRequestIdRef.current) return;

      await playBase64Audio(audioData.audio, audioData.format);
    } catch (err) {
      if (requestId === audioRequestIdRef.current) {
        console.error("Audio playback failed:", err);
        setError(err.message || "Unable to play audio.");
      }
    } finally {
      if (requestId === audioRequestIdRef.current) {
        setSpeakingMessageId(null);
      }
    }
  };

  const handleDeleteConversation = async (conversationId) => {
    try {
      await deleteAssistantConversation(conversationId);

      setConversations((previous) =>
        previous.filter((conversation) => conversation._id !== conversationId),
      );

      if (activeConversationId === conversationId) {
        requestIdRef.current += 1;
        handleStopAudio();

        setActiveConversationId(null);
        setMessages([]);
        setIsSending(false);
        setIsLoadingMessages(false);
        setStartingTaskId(null);
        setError("");
      }
    } catch (err) {
      console.error("Delete conversation failed:", err);

      setError(
        err.response?.data?.message ||
          "Unable to delete conversation. Please try again.",
      );

      throw err;
    }
  };

  const sidebar = (
    <ConversationSidebar
      conversations={conversations}
      activeConversationId={activeConversationId}
      onSelect={handleSelectConversation}
      onNew={handleNewConversation}
      isLoading={isLoadingConversations}
      onDelete={handleDeleteConversation}
    />
  );

  return (
    <div className="flex h-full min-h-0 w-full overflow-hidden bg-[var(--surface)] text-[var(--text-primary)]">
      <aside className="hidden h-full min-h-0 w-72 shrink-0 border-r border-[var(--border)] md:flex [&>*]:w-full">
        {sidebar}
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="h-full w-[min(85%,320px)] bg-[var(--surface)] shadow-2xl [&>*]:h-full [&>*]:w-full">
            {sidebar}
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close conversations"
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open conversations"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] md:hidden"
            >
              <Menu size={20} />
            </button>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-600/10 text-violet-500">
              <Bot size={21} />
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                DoNow AI
              </h1>

              <p className="flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span className="truncate">Your execution assistant</span>
              </p>
            </div>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              aria-label="Response language"
              title="Choose language for the next response"
              className="h-9 max-w-[125px] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 text-xs font-medium text-[var(--text-primary)] outline-none transition focus:border-violet-500 sm:max-w-[160px] sm:px-3"
            >
              {SUPPORTED_LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>
                  {language.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleNewConversation}
              title="New conversation"
              aria-label="New conversation"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] hover:text-violet-500"
            >
              <Plus size={18} />
            </button>

            <div className="hidden items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/5 px-3 py-1.5 text-xs font-medium text-violet-500 lg:flex">
              <Sparkles size={13} />
              Sarvam AI
            </div>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="mx-3 mt-3 flex shrink-0 items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 px-3 py-2.5 text-sm text-red-500 sm:mx-5"
          >
            <AlertCircle size={17} className="mt-0.5 shrink-0" />

            <p className="min-w-0 flex-1 break-words">{error}</p>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="shrink-0 rounded-md p-0.5 hover:bg-red-500/10"
            >
              <X size={16} />
            </button>
          </div>
        )}

        <main
          ref={messagesContainerRef}
          className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-3 py-5 sm:px-5 sm:py-6"
        >
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
            {isLoadingMessages ? (
              <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
                <Loader2 size={18} className="animate-spin" />
                Loading conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="flex min-h-[min(350px,60dvh)] flex-col items-center justify-center px-4 text-center">
                <div className="mb-5 flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-violet-600/10 text-violet-500">
                  <Bot size={32} />
                </div>

                <h2 className="text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
                  What do you want to accomplish?
                </h2>

                <p className="mt-2 max-w-md text-sm leading-6 text-[var(--text-secondary)]">
                  Tell me your goal, your available time, or what's holding you
                  back. Let's turn your intentions into action.
                </p>

                <div className="mt-6 grid w-full max-w-lg gap-2 sm:grid-cols-2">
                  {[
                    "Help me plan my day",
                    "Break down a big goal",
                    "Help me stop procrastinating",
                    "I feel overwhelmed. Where do I start?",
                  ].map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => handleSendMessage(suggestion)}
                      disabled={isSending}
                      className="min-h-12 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-left text-sm text-[var(--text-secondary)] transition hover:border-violet-500/40 hover:bg-violet-500/5 hover:text-violet-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-500 active:scale-[0.98] disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => (
                <ChatMessage
                  key={message._id}
                  message={message}
                  onPlayAudio={handlePlayAudio}
                  onStopAudio={handleStopAudio}
                  isSpeaking={speakingMessageId === message._id}
                  startingTaskId={startingTaskId}
                  onStartTask={handleStartTask}
                />
              ))
            )}

            {isSending && (
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600/10 text-violet-500">
                  <Bot size={19} />
                </div>

                <div className="flex items-center gap-2 rounded-2xl rounded-bl-md border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--text-muted)]">
                  <Loader2 size={15} className="animate-spin" />
                  Thinking...
                </div>
              </div>
            )}
          </div>
        </main>

        <div className="w-full shrink-0 border-t border-[var(--border)] bg-[var(--surface)] pb-[env(safe-area-inset-bottom)]">
          <ChatInput
            onSend={handleSendMessage}
            isLoading={isSending}
            disabled={isLoadingMessages}
          />
        </div>
      </div>
    </div>
  );
};

export default Assistant;
