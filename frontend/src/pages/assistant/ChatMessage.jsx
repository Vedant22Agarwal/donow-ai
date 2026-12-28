import React from "react";
import {
  Bot,
  User,
  Volume2,
  Square,
  Clock,
  Target,
  Play,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

const ChatMessage = ({
  message,
  onPlayAudio,
  onStopAudio,
  onStartTask,
  startingTaskId,
  isSpeaking = false,
}) => {
  const isUser = message.role === "user";

  // Structured decision data returned by the backend.
  const decision = message.decision;

  const recommendedTask =
    decision?.taskEvaluation?.recommendedTask ||
    decision?.decision?.recommendedTask ||
    decision?.recommendedTask;

  const recommendedGoal =
    decision?.decision?.recommendedGoal ||
    decision?.taskEvaluation?.goal ||
    decision?.recommendedGoal;

  const taskId = recommendedTask?.id || recommendedTask?._id;

  const isStarting = Boolean(startingTaskId && startingTaskId === taskId);

  const isCompleted = recommendedTask?.status === "completed";
  const isInProgress = recommendedTask?.status === "in_progress";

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
        {/* Normal chat message */}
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
                    <h3 className="mb-2 mt-3 font-semibold">{children}</h3>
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
                  li: ({ children }) => <li className="pl-1">{children}</li>,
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

        {/* Structured task recommendation */}
        {!isUser && recommendedTask && (
          <div className="mt-3 overflow-hidden rounded-2xl border border-violet-500/25 bg-[var(--surface)]">
            <div className="flex items-center gap-2 border-b border-[var(--border)] bg-violet-500/5 px-4 py-3">
              <Target size={16} className="text-violet-500" />
              <span className="text-xs font-semibold uppercase tracking-wide text-violet-500">
                Recommended next task
              </span>
            </div>

            <div className="space-y-3 p-4">
              {recommendedGoal?.title && (
                <p className="text-xs text-[var(--text-muted)]">
                  Goal: {recommendedGoal.title}
                </p>
              )}

              <h3 className="text-base font-semibold leading-snug text-[var(--text-primary)]">
                {recommendedTask.title}
              </h3>

              {recommendedTask.description && (
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {recommendedTask.description}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {recommendedTask.priority && (
                  <span className="rounded-lg bg-[var(--surface-secondary)] px-2.5 py-1 text-xs capitalize text-[var(--text-secondary)]">
                    {recommendedTask.priority} priority
                  </span>
                )}

                {recommendedTask.estimatedDuration && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--surface-secondary)] px-2.5 py-1 text-xs text-[var(--text-secondary)]">
                    <Clock size={13} />
                    {recommendedTask.estimatedDuration} min
                  </span>
                )}
              </div>

              {decision?.decision?.reason && (
                <div className="rounded-xl bg-[var(--surface-secondary)] p-3">
                  <p className="mb-1 text-xs font-semibold text-[var(--text-secondary)]">
                    Why this task?
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                    {decision.decision.reason}
                  </p>
                </div>
              )}

              {/* Task action states */}
              {isCompleted ? (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-500/10 px-3 py-3 text-sm font-medium text-emerald-600">
                  <CheckCircle2 size={17} />
                  Task completed
                </div>
              ) : isInProgress ? (
                <div className="flex items-center gap-2 rounded-xl bg-blue-500/10 px-3 py-3 text-sm font-medium text-blue-500">
                  <Play size={16} fill="currentColor" />
                  Task in progress
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartTask?.(taskId)}
                  disabled={!onStartTask || !taskId || Boolean(startingTaskId)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isStarting ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      Starting...
                    </>
                  ) : (
                    <>
                      <Play size={15} fill="currentColor" />
                      Start Task
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Audio playback */}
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
