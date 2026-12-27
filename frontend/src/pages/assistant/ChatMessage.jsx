import React from "react";
import { Bot, User, Volume2, Square } from "lucide-react";

const ChatMessage = ({
  message,
  onPlayAudio,
  onStopAudio,
  isSpeaking = false,
}) => {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex w-full gap-3 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {!isUser && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600/10 text-violet-500">
          <Bot size={19} />
        </div>
      )}

      <div
        className={`group max-w-[85%] sm:max-w-[75%] ${
          isUser ? "order-1" : ""
        }`}
      >
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-7 whitespace-pre-wrap break-words ${
            isUser
              ? "rounded-br-md bg-violet-600 text-white"
              : "rounded-bl-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
          }`}
        >
          {message.content}
        </div>

        {!isUser && onPlayAudio && (
          <button
            type="button"
            onClick={() =>
              isSpeaking
                ? onStopAudio?.()
                : onPlayAudio(message.content, message._id)
            }
            className={`mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition-colors duration-200 ${
              isSpeaking
                ? "bg-red-500/10 text-red-500 hover:bg-red-500/15"
                : "text-[var(--text-muted)] hover:bg-[var(--surface-secondary)] hover:text-violet-500"
            }`}
            aria-label={isSpeaking ? "Stop audio" : "Listen to response"}
          >
            {isSpeaking ? (
              <>
                <Square size={13} fill="currentColor" />
                Stop
              </>
            ) : (
              <>
                <Volume2 size={14} />
                Listen
              </>
            )}
          </button>
        )}
      </div>

      {isUser && (
        <div className="order-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--text-secondary)]">
          <User size={18} />
        </div>
      )}
    </div>
  );
};

export default ChatMessage;
