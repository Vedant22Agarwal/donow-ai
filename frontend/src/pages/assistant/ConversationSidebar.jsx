import React, { useEffect, useState } from "react";
import {
  MessageSquare,
  Plus,
  Clock3,
  Bot,
  Trash2,
  Loader2,
  X,
} from "lucide-react";

const ConversationSidebar = ({
  conversations = [],
  activeConversationId,
  onSelect,
  onNew,
  onDelete,
  isLoading = false,
}) => {
  const [deletingId, setDeletingId] = useState(null);
  const [conversationToDelete, setConversationToDelete] = useState(null);

  const isDeleting = Boolean(deletingId);

  useEffect(() => {
    if (!conversationToDelete || isDeleting) return;

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setConversationToDelete(null);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => {
      window.removeEventListener("keydown", handleEscape);
    };
  }, [conversationToDelete, isDeleting]);

  const formatDate = (date) => {
    if (!date) return "";

    const value = new Date(date);

    if (Number.isNaN(value.getTime())) return "";

    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    const isSameDay = (a, b) =>
      a.getDate() === b.getDate() &&
      a.getMonth() === b.getMonth() &&
      a.getFullYear() === b.getFullYear();

    if (isSameDay(value, today)) {
      return value.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    }

    if (isSameDay(value, yesterday)) {
      return "Yesterday";
    }

    return value.toLocaleDateString([], {
      day: "numeric",
      month: "short",
      year: value.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  };

  const handleDelete = async () => {
    if (!conversationToDelete || isDeleting) return;

    try {
      setDeletingId(conversationToDelete._id);

      await onDelete(conversationToDelete._id);

      setConversationToDelete(null);
    } catch (error) {
      console.error("Unable to delete conversation:", error);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <>
      <aside className="flex h-full min-h-0 w-full flex-col border-r border-[var(--border)] bg-[var(--surface)]">
        {/* Sidebar Header */}
        <div className="border-b border-[var(--border)] p-4">
          <div className="mb-4 flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600/10 text-violet-500">
              <Bot size={19} />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                DoNow Assistant
              </h2>

              <p className="text-xs text-[var(--text-muted)]">
                Your execution partner
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNew}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-violet-700"
          >
            <Plus size={17} />
            New conversation
          </button>
        </div>

        {/* Conversation Heading */}
        <div className="flex items-center justify-between px-4 pb-2 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Recent conversations
          </h3>

          <span className="text-xs tabular-nums text-[var(--text-muted)]">
            {conversations.length}
          </span>
        </div>

        {/* Conversation List */}
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto px-2 pb-4">
          {isLoading ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="h-14 animate-pulse rounded-xl bg-[var(--surface-secondary)]"
                />
              ))}
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-10 text-center">
              <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface-secondary)] text-[var(--text-muted)]">
                <MessageSquare size={20} />
              </div>

              <p className="text-sm font-medium text-[var(--text-secondary)]">
                No conversations yet
              </p>

              <p className="mt-1 text-xs leading-5 text-[var(--text-muted)]">
                Start a conversation to see your chat history here.
              </p>
            </div>
          ) : (
            conversations.map((conversation) => {
              const isActive = conversation._id === activeConversationId;

              const isCurrentDeleting = deletingId === conversation._id;

              return (
                <div
                  key={conversation._id}
                  className={`group flex items-start gap-2 rounded-xl px-3 py-3 transition-colors duration-200 ${
                    isActive
                      ? "bg-violet-600/10"
                      : "hover:bg-[var(--surface-secondary)]"
                  }`}
                >
                  {/* Select Conversation */}
                  <button
                    type="button"
                    onClick={() => onSelect(conversation._id)}
                    disabled={isCurrentDeleting}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <MessageSquare
                      size={16}
                      className={`mt-0.5 shrink-0 ${
                        isActive
                          ? "text-violet-500"
                          : "text-[var(--text-muted)]"
                      }`}
                    />

                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-medium ${
                          isActive
                            ? "text-violet-600"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {conversation.title || "New conversation"}
                      </p>

                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <Clock3 size={11} />
                        <span>{formatDate(conversation.lastMessageAt)}</span>
                      </div>
                    </div>
                  </button>

                  {/* Delete Button */}
                  <button
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      setConversationToDelete(conversation);
                    }}
                    disabled={isCurrentDeleting}
                    title="Delete conversation"
                    aria-label={`Delete ${conversation.title || "conversation"}`}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] opacity-100 transition-all duration-200 hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                  >
                    {isCurrentDeleting ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Trash2 size={15} />
                    )}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="border-t border-[var(--border)] px-4 py-3">
          <p className="text-center text-[11px] text-[var(--text-muted)]">
            Your conversations are saved automatically.
          </p>
        </div>
      </aside>

      {/* Custom Delete Confirmation Modal */}
      {conversationToDelete && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in duration-200"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setConversationToDelete(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <h3
                id="delete-dialog-title"
                className="text-base font-semibold text-[var(--text-primary)]"
              >
                Delete conversation
              </h3>

              <button
                type="button"
                onClick={() => setConversationToDelete(null)}
                disabled={isDeleting}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-red-500/10 text-red-500">
                <Trash2 size={22} />
              </div>

              <p className="text-sm leading-6 text-[var(--text-secondary)]">
                Are you sure you want to delete{" "}
                <span className="font-semibold text-[var(--text-primary)]">
                  "{conversationToDelete.title || "New conversation"}"
                </span>
                ?
              </p>

              <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                All messages in this conversation will be permanently deleted.
                This action cannot be undone.
              </p>
            </div>

            {/* Modal Actions */}
            <div className="flex justify-end gap-3 border-t border-[var(--border)] bg-[var(--surface-secondary)]/50 px-5 py-4">
              <button
                type="button"
                onClick={() => setConversationToDelete(null)}
                disabled={isDeleting}
                className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-secondary)] disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex items-center gap-2 rounded-xl bg-red-500 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Trash2 size={15} />
                )}

                {isDeleting ? "Deleting..." : "Delete conversation"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ConversationSidebar;
