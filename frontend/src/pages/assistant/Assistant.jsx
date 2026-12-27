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
} from "../../services/assistantService.js";

import { synthesizeSpeech } from "../../services/voiceService.js";
import { playBase64Audio, stopAudio } from "../../utils/audio.js";

const Assistant = () => {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);

  const [isLoadingConversations, setIsLoadingConversations] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [error, setError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const messagesEndRef = useRef(null);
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

  const handleStopAudio = () => {
    audioRequestIdRef.current += 1;
    stopAudio();
    setSpeakingMessageId(null);
  };

  const loadConversations = useCallback(async () => {
    try {
      setIsLoadingConversations(true);

      const data = await getAssistantConversations();

      setConversations(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Unable to load conversations:", err);
      setError(err.response?.data?.message || "Unable to load conversations.");
    } finally {
      setIsLoadingConversations(false);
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
    setSidebarOpen(false);

    try {
      const data = await getAssistantConversation(conversationId);

      if (requestId !== requestIdRef.current) return;

      setMessages(data.messages || []);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      console.error("Unable to load conversation:", err);

      setError(
        err.response?.data?.message || "Unable to open this conversation."
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoadingMessages(false);
      }
    }
  };

  const handleSendMessage = async (message) => {
    if (!message.trim() || isSending) return;

    const requestId = requestIdRef.current;
    const previousConversationId = activeConversationId;

    setError("");
    setIsSending(true);

    const optimisticMessage = {
      _id: `temp-${Date.now()}`,
      role: "user",
      content: message,
      createdAt: new Date().toISOString(),
    };

    setMessages((previous) => [...previous, optimisticMessage]);

    try {
      const data = await sendAssistantMessage({
        conversationId: previousConversationId,
        message,
        language: "auto",
      });

      if (requestId !== requestIdRef.current) return;

      const assistantMessage = {
        _id: `assistant-${Date.now()}`,
        role: "assistant",
        content: data.reply,
        createdAt: new Date().toISOString(),
      };

      setActiveConversationId(data.conversationId);
      setMessages((previous) => [...previous, assistantMessage]);

      await loadConversations();
    } catch (err) {
      if (requestId !== requestIdRef.current) return;

      console.error("Assistant message failed:", err);

      setMessages((previous) =>
        previous.filter((item) => item._id !== optimisticMessage._id)
      );

      setError(
        err.response?.data?.message ||
          "Something went wrong. Please try sending your message again."
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setIsSending(false);
      }
    }
  };

  const handlePlayAudio = async (text, messageId) => {
    const requestId = ++audioRequestIdRef.current;

    stopAudio();
    setSpeakingMessageId(messageId);

    try {
      const audioData = await synthesizeSpeech({
        text,
        languageCode: "en-IN",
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
        previous.filter((conversation) => conversation._id !== conversationId)
      );

      if (activeConversationId === conversationId) {
        requestIdRef.current += 1;
        handleStopAudio();

        setActiveConversationId(null);
        setMessages([]);
        setIsSending(false);
        setIsLoadingMessages(false);
        setError("");
      }
    } catch (err) {
      console.error("Delete conversation failed:", err);

      setError(
        err.response?.data?.message ||
          "Unable to delete conversation. Please try again."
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
      {/* Desktop conversation sidebar */}
      <aside className="hidden h-full min-h-0 w-72 shrink-0 border-r border-[var(--border)] md:flex [&>*]:w-full">
        {sidebar}
      </aside>

      {/* Mobile conversation sidebar */}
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

      {/* Main chat area */}
      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center justify-between border-b border-[var(--border)] px-3 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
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

          <button
            type="button"
            onClick={handleNewConversation}
            title="New conversation"
            aria-label="New conversation"
            className="ml-3 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] hover:text-violet-500 md:hidden"
          >
            <Plus size={18} />
          </button>

          <div className="ml-3 hidden shrink-0 items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/5 px-3 py-1.5 text-xs font-medium text-violet-500 sm:flex">
            <Sparkles size={13} />
            Sarvam AI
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

        {/* Scrollable messages area */}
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

            <div ref={messagesEndRef} />
          </div>
        </main>

        {/* Fixed bottom chat input */}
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