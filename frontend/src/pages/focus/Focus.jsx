import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Play,
  Pause,
  CheckCircle2,
  Clock3,
  Target,
  Zap,
  Flame,
  ChevronDown,
  Sparkles,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import api from "../../services/api";

function Focus() {
  const [sessions, setSessions] = useState([]);
  const [selectedKey, setSelectedKey] = useState("");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const timerRef = useRef(null);

  // Only valid scheduled or active sessions can be selected.
  const selectableSessions = useMemo(
  () =>
    sessions.filter(
      (item) =>
        ["scheduled", "active"].includes(item.status) &&
        !["completed", "cancelled"].includes(item.taskStatus),
    ),
  [sessions],
);

  const selectedSession = useMemo(
    () => selectableSessions.find((item) => item.key === selectedKey) || null,
    [selectableSessions, selectedKey],
  );

  // Load plans and their scheduled focus sessions.
  const loadSessions = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/planner", {
        params: { limit: 100 },
      });

      const plans = response.data.plans || [];

      const eligiblePlans = plans.filter((plan) =>
        ["approved", "active", "paused", "completed"].includes(plan.status),
      );

      const detailResponses = await Promise.allSettled(
        eligiblePlans.map((plan) => api.get(`/planner/${plan._id}`)),
      );

      const allSessions = [];

      detailResponses.forEach((result) => {
        if (result.status !== "fulfilled") return;

        const plan = result.value.data.plan;
        if (!plan) return;

        (plan.schedule || []).forEach((item) => {
          if (
            item.type !== "task" ||
            !item.task ||
            typeof item.task !== "object" ||
            !item.task._id
          ) {
            return;
          }

          if (!["scheduled", "active", "completed"].includes(item.status)) {
            return;
          }

          allSessions.push({
            key: `${plan._id}_${item._id}`,
            planId: plan._id,
            sessionId: item._id,
            planTitle: plan.title,
            goalTitle: plan.goal?.title || "Goal",
            title: item.title || item.task.title,
            description: item.task.description || "",
            priority: item.priority || item.task.priority || "medium",
            status: item.status,
            duration: item.duration || 0,
            actualDuration: item.actualDuration || 0,
            actualStartedAt: item.actualStartedAt,
            scheduledAt: item.scheduledAt,
            scheduledEndAt: item.scheduledEndAt,
            taskStatus: item.task.status,
          });
        });
      });

      allSessions.sort((a, b) => {
        if (a.status === "active" && b.status !== "active") return -1;
        if (b.status === "active" && a.status !== "active") return 1;

        return new Date(a.scheduledAt) - new Date(b.scheduledAt);
      });

      setSessions(allSessions);

      // IMPORTANT: Use the same conditions as selectableSessions.
      // This prevents selecting a completed task whose schedule entry
      // still happens to have status "scheduled".
      const availableSessions = allSessions.filter(
        (item) =>
          ["scheduled", "active"].includes(item.status) &&
          !["completed", "cancelled"].includes(item.taskStatus),
      );

      setSelectedKey((current) => {
        if (current && availableSessions.some((item) => item.key === current)) {
          return current;
        }

        return availableSessions[0]?.key || "";
      });
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load focus sessions.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  // Recover timer state from the backend.
  useEffect(() => {
    if (!selectedSession) {
      setElapsedSeconds(0);
      return;
    }

    let cancelled = false;

    const recoverTimer = async () => {
      try {
        setError("");

        const response = await api.get(
          `/focus/${selectedSession.planId}/${selectedSession.sessionId}/timer`,
        );

        if (cancelled) return;

        const timer = response.data.timer;

        const serverTime = timer.serverTime
          ? new Date(timer.serverTime).getTime()
          : Date.now();

        const elapsedAtFetch = (timer.elapsedMinutes || 0) * 60;

        const extraSeconds = timer.isRunning
          ? Math.max(0, Math.floor((Date.now() - serverTime) / 1000))
          : 0;

        setElapsedSeconds(elapsedAtFetch + extraSeconds);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message || "Could not recover timer state.",
          );
        }
      }
    };

    recoverTimer();

    return () => {
      cancelled = true;
    };
  }, [selectedSession?.key]);

  // Update the timer locally every second while active.
  useEffect(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (selectedSession?.status === "active") {
      timerRef.current = setInterval(() => {
        setElapsedSeconds((previous) => previous + 1);
      }, 1000);
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [selectedSession?.key, selectedSession?.status]);

  const runAction = async (action) => {
    if (!selectedSession || actionLoading) return;

    try {
      setActionLoading(true);
      setError("");
      setSuccess("");

      await api.post(
        `/focus/${selectedSession.planId}/${selectedSession.sessionId}/${action}`,
      );

      const messages = {
        start: "Focus session started.",
        resume: "Focus session resumed.",
        pause: "Focus session paused.",
        complete: "Focus session completed.",
      };

      setSuccess(messages[action]);
      window.dispatchEvent(new Event("donow:focus-updated"));
      await loadSessions();
    } catch (err) {
      setError(err.response?.data?.message || "Focus session action failed.");
    } finally {
      setActionLoading(false);
    }
  };

  const refreshTimer = async () => {
    if (!selectedSession) return;

    try {
      setError("");

      const response = await api.get(
        `/focus/${selectedSession.planId}/${selectedSession.sessionId}/timer`,
      );

      const timer = response.data.timer;

      const serverTime = timer.serverTime
        ? new Date(timer.serverTime).getTime()
        : Date.now();

      const elapsedAtFetch = (timer.elapsedMinutes || 0) * 60;

      const extraSeconds = timer.isRunning
        ? Math.max(0, Math.floor((Date.now() - serverTime) / 1000))
        : 0;

      setElapsedSeconds(elapsedAtFetch + extraSeconds);
    } catch (err) {
      setError(err.response?.data?.message || "Could not refresh timer.");
    }
  };

  const totalSeconds = selectedSession ? selectedSession.duration * 60 : 0;

  const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);

  const progress =
    totalSeconds > 0 ? Math.min(100, (elapsedSeconds / totalSeconds) * 100) : 0;

  const formatTime = (seconds) => {
    const safeSeconds = Math.max(0, Math.floor(seconds));
    const hours = Math.floor(safeSeconds / 3600);
    const minutes = Math.floor((safeSeconds % 3600) / 60);
    const secs = safeSeconds % 60;

    if (hours > 0) {
      return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }

    return `${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const isActive = selectedSession?.status === "active";

  const isPaused =
    selectedSession?.status === "scheduled" &&
    Boolean(selectedSession?.actualStartedAt);

  const priorityClass = {
    urgent: "bg-red-500/10 text-red-500",
    high: "bg-orange-500/10 text-orange-500",
    medium: "bg-blue-500/10 text-blue-500",
    low: "bg-slate-500/10 text-[var(--text-secondary)]",
  };

  // Statistics include all loaded completed sessions.
  const completedSessions = useMemo(
    () => sessions.filter((item) => item.status === "completed"),
    [sessions],
  );

  const completedCount = completedSessions.length;

  const completedFocusMinutes = completedSessions.reduce(
    (sum, item) => sum + (item.actualDuration || 0),
    0,
  );

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-violet-500" size={30} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 text-[var(--text-primary)]">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-violet-500">
            <Zap size={16} />
            Deep work mode
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Focus Workspace
          </h1>

          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            One task at a time. Give it your full attention.
          </p>
        </div>

        <div className="flex w-fit items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-4 py-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isActive ? "animate-pulse bg-emerald-500" : "bg-slate-400"
            }`}
          />

          <span className="text-xs font-medium text-emerald-500">
            {isActive
              ? "Focus session active"
              : isPaused
                ? "Session paused"
                : "Ready to focus"}
          </span>
        </div>
      </header>

      {/* Messages */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-500">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-500">
          {success}
        </div>
      )}

      {/* No available sessions */}
      {!selectedSession ? (
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <Target size={36} className="mx-auto text-violet-500" />

          <h2 className="mt-5 text-xl font-bold">
            No focus sessions available
          </h2>

          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            All available sessions may be completed, or you may need to approve
            a plan to generate scheduled tasks.
          </p>

          <button
            onClick={loadSessions}
            disabled={loading}
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:opacity-60"
          >
            <RefreshCw size={16} />
            Refresh sessions
          </button>
        </section>
      ) : (
        <>
          {/* Main Focus Card */}
          <section className="relative overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface-secondary)] p-5 shadow-sm sm:p-8 lg:p-10">
            <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-violet-500/10 blur-3xl" />

            <div className="relative grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-center">
              {/* Task information */}
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-500">
                    Current focus
                  </span>

                  <span
                    className={`rounded-lg px-3 py-1 text-xs font-medium ${
                      priorityClass[selectedSession.priority] ||
                      priorityClass.medium
                    }`}
                  >
                    {selectedSession.priority} priority
                  </span>
                </div>

                <h2 className="mt-6 text-2xl font-bold leading-tight sm:text-3xl">
                  {selectedSession.title}
                </h2>

                <p className="mt-3 max-w-md text-sm leading-relaxed text-[var(--text-secondary)]">
                  {selectedSession.description ||
                    "Focus on completing this task with full attention."}
                </p>

                <div className="mt-7 space-y-4">
                  <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <Target size={18} className="shrink-0 text-violet-500" />
                    {selectedSession.goalTitle}
                  </div>

                  <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <Clock3 size={18} className="shrink-0 text-violet-500" />
                    Scheduled duration: {selectedSession.duration} minutes
                  </div>

                  <div className="flex items-center gap-3 text-sm text-[var(--text-secondary)]">
                    <Flame size={18} className="shrink-0 text-orange-500" />
                    Stay consistent. You're building momentum.
                  </div>
                </div>

                {/* Task selector */}
                <div className="relative mt-8 max-w-sm">
                  <label className="mb-2 block text-xs font-medium text-[var(--text-secondary)]">
                    Choose a scheduled session
                  </label>

                  <div className="relative">
                    <select
                      value={selectedKey}
                      disabled={isActive || actionLoading}
                      onChange={(event) => {
                        setSuccess("");
                        setError("");
                        setSelectedKey(event.target.value);
                      }}
                      className="w-full appearance-none rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 pr-10 text-sm text-[var(--text-primary)] outline-none transition focus:border-violet-500 disabled:opacity-60"
                    >
                      {selectableSessions.map((item) => (
                        <option key={item.key} value={item.key}>
                          {item.title} ({item.status})
                        </option>
                      ))}
                    </select>

                    <ChevronDown
                      size={17}
                      className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-secondary)]"
                    />
                  </div>

                  {isActive && (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      Pause or complete this session before switching tasks.
                    </p>
                  )}
                </div>
              </div>

              {/* Timer */}
              <div className="flex flex-col items-center justify-center">
                <div className="relative flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72">
                  <svg
                    viewBox="0 0 240 240"
                    className="absolute inset-0 h-full w-full -rotate-90"
                  >
                    <circle
                      cx="120"
                      cy="120"
                      r="108"
                      stroke="currentColor"
                      strokeWidth="5"
                      fill="none"
                      className="text-[var(--border)]"
                    />

                    <circle
                      cx="120"
                      cy="120"
                      r="108"
                      stroke="#8b5cf6"
                      strokeWidth="5"
                      fill="none"
                      strokeLinecap="round"
                      strokeDasharray={`${2 * Math.PI * 108}`}
                      strokeDashoffset={`${
                        2 * Math.PI * 108 * (1 - progress / 100)
                      }`}
                      className="transition-all duration-500"
                    />
                  </svg>

                  <div className="flex flex-col items-center">
                    <span className="text-xs font-medium uppercase tracking-[0.2em] text-violet-500">
                      Time remaining
                    </span>

                    <span className="mt-3 text-4xl font-bold tracking-tight tabular-nums sm:text-5xl">
                      {formatTime(remainingSeconds)}
                    </span>

                    <span className="mt-3 text-sm text-[var(--text-secondary)]">
                      {formatTime(elapsedSeconds)} focused
                    </span>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {!isActive ? (
                    <button
                      disabled={actionLoading}
                      onClick={() => runAction(isPaused ? "resume" : "start")}
                      className="flex items-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {actionLoading ? (
                        <Loader2 size={17} className="animate-spin" />
                      ) : (
                        <Play size={17} fill="currentColor" />
                      )}

                      {isPaused ? "Resume Focus" : "Start Focus"}
                    </button>
                  ) : (
                    <button
                      disabled={actionLoading}
                      onClick={() => runAction("pause")}
                      className="flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-sm font-semibold text-white transition hover:bg-amber-400 disabled:opacity-60"
                    >
                      {actionLoading ? (
                        <Loader2 size={17} className="animate-spin" />
                      ) : (
                        <Pause size={17} fill="currentColor" />
                      )}
                      Pause Focus
                    </button>
                  )}

                  <button
                    onClick={refreshTimer}
                    disabled={actionLoading}
                    aria-label="Refresh timer"
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 text-[var(--text-secondary)] transition hover:opacity-75 disabled:opacity-50"
                  >
                    <RefreshCw size={18} />
                  </button>
                </div>

                {isActive && (
                  <button
                    disabled={actionLoading}
                    onClick={() => runAction("complete")}
                    className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-5 py-3 text-sm font-medium text-emerald-500 transition hover:bg-emerald-500/15 disabled:opacity-50"
                  >
                    <CheckCircle2 size={18} />
                    Complete session
                  </button>
                )}

                {remainingSeconds === 0 && isActive && (
                  <p className="mt-3 text-center text-xs text-amber-500">
                    Scheduled time reached. You can complete the session when
                    you're finished.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* Session Progress */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-sm text-[var(--text-secondary)]">
                Session progress
              </p>

              <p className="mt-2 text-2xl font-bold">{Math.round(progress)}%</p>

              <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
                <div
                  className="h-full rounded-full bg-violet-500 transition-all duration-500"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-sm text-[var(--text-secondary)]">
                Completed focus minutes
              </p>

              <p className="mt-2 text-2xl font-bold">
                {completedFocusMinutes}m
              </p>

              <p className="mt-2 text-xs text-emerald-500">
                Recorded by completed sessions
              </p>
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-sm text-[var(--text-secondary)]">
                Completed sessions
              </p>

              <p className="mt-2 text-2xl font-bold">{completedCount}</p>

              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Across loaded plans
              </p>
            </div>
          </section>
        </>
      )}

      {/* Focus Tips */}
      <section className="flex flex-col gap-3 rounded-2xl border border-violet-500/20 bg-violet-500/5 p-5 sm:flex-row sm:items-center">
        <div className="rounded-xl bg-violet-500/10 p-3">
          <Sparkles size={21} className="text-violet-500" />
        </div>

        <div>
          <h3 className="text-sm font-semibold">A little reminder</h3>

          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Don't aim for perfect productivity. Aim for uninterrupted progress.
          </p>
        </div>
      </section>
    </div>
  );
}

export default Focus;
