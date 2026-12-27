
import React from "react";
import { Bot, User, Volume2, Square } from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const ChatMessage = ({
  message,
  onPlayAudio,
  onStopAudio,
  isSpeaking = false,
}) => {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex w-full items-start gap-3 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {!isUser && (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-600/10 text-violet-500">
          <Bot size={19} />
        </div>
      )}

      <div
        className={`group min-w-0 max-w-[90%] sm:max-w-[80%] ${
          isUser ? "order-1" : ""
        }`}
      >
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-7 break-words ${
            isUser
              ? "rounded-br-md bg-violet-600 text-white whitespace-pre-wrap"
              : "rounded-bl-md border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)]"
          }`}
        >
          {isUser ? (
            message.content
          ) : (
            <div className="chat-markdown">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  p: ({ children }) => (
                    <p className="mb-3 last:mb-0">{children}</p>
                  ),
                  h1: ({ children }) => (
                    <h1 className="mb-3 mt-4 text-lg font-bold first:mt-0">
                      {children}
                    </h1>
                  ),
                  h2: ({ children }) => (
                    <h2 className="mb-2 mt-4 text-base font-bold first:mt-0">
                      {children}
                    </h2>
                  ),
                  h3: ({ children }) => (
                    <h3 className="mb-2 mt-3 font-semibold">
                      {children}
                    </h3>
                  ),
                  ul: ({ children }) => (
                    <ul className="mb-3 ml-5 list-disc space-y-1">
                      {children}
                    </ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="mb-3 ml-5 list-decimal space-y-1">
                      {children}
                    </ol>
                  ),
                  li: ({ children }) => (
                    <li className="pl-1">{children}</li>
                  ),
                  strong: ({ children }) => (
                    <strong className="font-semibold text-[var(--text-primary)]">
                      {children}
                    </strong>
                  ),
                  blockquote: ({ children }) => (
                    <blockquote className="my-3 border-l-2 border-violet-500 pl-3 text-[var(--text-secondary)]">
                      {children}
                    </blockquote>
                  ),
                  code: ({ children, className }) => {
                    const isBlock = className?.includes("language-");

                    return isBlock ? (
                      <code className="block overflow-x-auto rounded-lg bg-[var(--surface-secondary)] p-3 text-xs">
                        {children}
                      </code>
                    ) : (
                      <code className="rounded bg-[var(--surface-secondary)] px-1.5 py-0.5 text-xs">
                        {children}
                      </code>
                    );
                  },
                  pre: ({ children }) => (
                    <pre className="my-3 max-w-full overflow-x-auto rounded-lg bg-[var(--surface-secondary)] p-3">
                      {children}
                    </pre>
                  ),
                  a: ({ children, href }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-violet-500 underline underline-offset-2"
                    >
                      {children}
                    </a>
                  ),
                }}
              >
                {message.content || ""}
              </ReactMarkdown>
            </div>
          )}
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
