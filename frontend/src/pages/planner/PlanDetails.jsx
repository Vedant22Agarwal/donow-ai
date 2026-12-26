import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Target,
  CheckCircle2,
  Circle,
  CircleDot,
  Coffee,
  ListTodo,
  Loader2,
  AlertCircle,
  RefreshCw,
  Sparkles,
  Check,
  X,
  Save,
  CalendarClock,
} from "lucide-react";

import api from "../../services/api";

const statusStyles = {
  draft: "bg-amber-500/10 text-amber-500",
  approved: "bg-blue-500/10 text-blue-500",
  active: "bg-emerald-500/10 text-emerald-500",
  completed: "bg-violet-500/10 text-violet-500",
  paused: "bg-orange-500/10 text-orange-500",
  cancelled: "bg-red-500/10 text-red-500",
};

const taskStatusStyles = {
  todo: "text-[var(--text-muted)]",
  in_progress: "text-blue-500",
  completed: "text-emerald-500",
  cancelled: "text-red-500",
};

function formatMinutes(minutes = 0) {
  const value = Number(minutes) || 0;
  const hours = Math.floor(value / 60);
  const remaining = value % 60;

  if (hours && remaining) return `${hours}h ${remaining}m`;
  if (hours) return `${hours}h`;
  return `${remaining}m`;
}

function formatDate(date, timezone = "Asia/Kolkata") {
  if (!date) return "Not scheduled";

  return new Date(date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: timezone,
  });
}

function formatTime(date, timezone = "Asia/Kolkata") {
  if (!date) return "--:--";

  return new Date(date).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: timezone,
  });
}

function getDateKey(date, timezone = "Asia/Kolkata") {
  if (!date) return "unscheduled";

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(date));
}

function getScheduleGroups(schedule = [], timezone = "Asia/Kolkata") {
  const sorted = [...schedule].sort((a, b) => {
    if (!a.scheduledAt) return 1;
    if (!b.scheduledAt) return -1;

    return new Date(a.scheduledAt) - new Date(b.scheduledAt);
  });

  const groups = new Map();

  sorted.forEach((item) => {
    const key = getDateKey(item.scheduledAt, timezone);

    if (!groups.has(key)) {
      groups.set(key, []);
    }

    groups.get(key).push(item);
  });

  return Array.from(groups.entries()).map(([date, items]) => ({
    date,
    items,
    label:
      date === "unscheduled"
        ? "Unscheduled"
        : formatDate(items[0]?.scheduledAt, timezone),
  }));
}

function getTaskStatus(item) {
  return item.task?.status || item.status || "scheduled";
}

function ScheduleItem({ item, timezone }) {
  const isBreak = item.type === "break";

  const task = item.task && typeof item.task === "object" ? item.task : null;

  const title =
    item.title || task?.title || (isBreak ? "Break" : "Untitled task");

  const status = getTaskStatus(item);
  const priority = item.priority || task?.priority;

  return (
    <div className="flex gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4">
      <div className="flex w-20 shrink-0 flex-col text-xs text-[var(--text-muted)]">
        <span>{formatTime(item.scheduledAt, timezone)}</span>
        <span className="mt-1">
          {formatTime(item.scheduledEndAt, timezone)}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 gap-3">
        <div
          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
            isBreak
              ? "bg-orange-500/10 text-orange-500"
              : "bg-[var(--accent)]/10 text-[var(--accent)]"
          }`}
        >
          {isBreak ? <Coffee size={18} /> : <ListTodo size={18} />}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="break-words text-sm font-semibold text-[var(--text-primary)]">
              {title}
            </h4>

            {isBreak && (
              <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-medium text-orange-500">
                Break
              </span>
            )}
          </div>

          {task?.description && (
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              {task.description}
            </p>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            <span className="text-[var(--text-secondary)]">
              <Clock3 size={12} className="mr-1 inline" />
              {formatMinutes(item.duration)}
            </span>

            {!isBreak && priority && (
              <span className="capitalize text-[var(--text-secondary)]">
                {priority} priority
              </span>
            )}

            <span
              className={`capitalize ${
                taskStatusStyles[status] || "text-[var(--text-secondary)]"
              }`}
            >
              {status.replace("_", " ")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function PlanDetails() {
  const { planId } = useParams();

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);

  const [rescheduleForm, setRescheduleForm] = useState({
    durationDays: "",
    dailyAvailableMinutes: "",
    workingDays: [],
    timezone: "Asia/Kolkata",
  });

  const fetchPlan = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get(`/planner/${planId}`);

      setPlan(response.data.plan || null);
    } catch (err) {
      setPlan(null);
      setError(err.response?.data?.message || "Unable to load this plan.");
    } finally {
      setLoading(false);
    }
  }, [planId]);

  const openRescheduleModal = () => {
    setRescheduleForm({
      durationDays: String(plan.durationDays || ""),
      dailyAvailableMinutes: String(plan.dailyAvailableMinutes || ""),
      workingDays: [...(plan.workingDays || [])],
      timezone: plan.timezone || "Asia/Kolkata",
    });

    setError("");
    setSuccess("");
    setShowRescheduleModal(true);
  };

  const handleRescheduleChange = (field, value) => {
    setRescheduleForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  const toggleWorkingDay = (day) => {
    setRescheduleForm((previous) => {
      const selected = previous.workingDays.includes(day);

      return {
        ...previous,
        workingDays: selected
          ? previous.workingDays.filter((item) => item !== day)
          : [...previous.workingDays, day].sort((a, b) => a - b),
      };
    });
  };

  const handleReschedule = async (event) => {
    event.preventDefault();

    const durationDays = Number(rescheduleForm.durationDays);
    const dailyAvailableMinutes = Number(rescheduleForm.dailyAvailableMinutes);

    if (
      !Number.isInteger(durationDays) ||
      durationDays < 1 ||
      durationDays > 365
    ) {
      setError("Duration must be between 1 and 365 days.");
      return;
    }

    if (
      !Number.isInteger(dailyAvailableMinutes) ||
      dailyAvailableMinutes < 15 ||
      dailyAvailableMinutes > 1440
    ) {
      setError("Daily availability must be between 15 and 1440 minutes.");
      return;
    }

    if (
      rescheduleForm.workingDays.length < 1 ||
      rescheduleForm.workingDays.length > 7
    ) {
      setError("Select at least one working day.");
      return;
    }

    if (!rescheduleForm.timezone.trim()) {
      setError("Timezone is required.");
      return;
    }

    try {
      setRescheduling(true);
      setError("");
      setSuccess("");

      const payload = {
        durationDays,
        dailyAvailableMinutes,
        workingDays: rescheduleForm.workingDays,
        timezone: rescheduleForm.timezone.trim(),
      };

      const response = await api.patch(
        `/planner/${planId}/reschedule`,
        payload,
      );

      // Fetch the fully populated plan after rescheduling.
      const refreshedPlan = await api.get(`/planner/${planId}`);

      setPlan(refreshedPlan.data.plan || null);
      setShowRescheduleModal(false);

      setSuccess(response.data.message || "Plan rescheduled successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to reschedule this plan.",
      );
    } finally {
      setRescheduling(false);
    }
  };

  useEffect(() => {
    fetchPlan();
  }, [fetchPlan]);

  const timezone = plan?.timezone || "Asia/Kolkata";

  const scheduleGroups = useMemo(
    () => getScheduleGroups(plan?.schedule || [], timezone),
    [plan?.schedule, timezone],
  );

  // Draft plans use proposedTasks.
  // Approved/active plans use persisted tasks.
  const taskStats = useMemo(() => {
    const tasks = plan?.tasks || [];
    const proposedTasks = plan?.proposedTasks || [];
    const isDraft = plan?.status === "draft";

    if (isDraft) {
      return {
        total: proposedTasks.length,
        completed: 0,
        inProgress: 0,
        pending: proposedTasks.length,
        isDraft: true,
      };
    }

    return {
      total: tasks.length,
      completed: tasks.filter((task) => task.status === "completed").length,
      inProgress: tasks.filter((task) => task.status === "in_progress").length,
      pending: tasks.filter((task) => task.status === "todo").length,
      isDraft: false,
    };
  }, [plan?.tasks, plan?.proposedTasks, plan?.status]);

  const handleApprove = async () => {
    try {
      setApproving(true);
      setError("");
      setSuccess("");

      const response = await api.post(`/planner/${planId}/approve`);

      // Always fetch the fully populated plan after approval.
      const refreshedPlan = await api.get(`/planner/${planId}`);

      setPlan(refreshedPlan.data.plan || null);

      setSuccess(response.data.message || "Plan approved successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to approve or refresh this plan.",
      );
    } finally {
      setApproving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 size={32} className="animate-spin text-[var(--accent)]" />
      </div>
    );
  }

  if (error && !plan) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6">
          <AlertCircle className="mb-3 text-red-500" size={25} />
          <p className="text-sm text-red-500">{error}</p>

          <button
            onClick={fetchPlan}
            className="mt-4 flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]"
          >
            <RefreshCw size={15} />
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!plan) return null;

  const goal = plan.goal;
  const tasks = plan.tasks || [];
  const proposedTasks = plan.proposedTasks || [];
  const schedule = plan.schedule || [];

  const productiveMinutes =
    plan.totalProductiveMinutes ??
    schedule
      .filter((item) => item.type !== "break")
      .reduce((sum, item) => sum + (Number(item.duration) || 0), 0);

  const breakMinutes =
    plan.totalBreakMinutes ??
    schedule
      .filter((item) => item.type === "break")
      .reduce((sum, item) => sum + (Number(item.duration) || 0), 0);

  const displayedTasks = taskStats.isDraft ? proposedTasks : tasks;

  const completionPercentage =
    taskStats.total > 0
      ? Math.round((taskStats.completed / taskStats.total) * 100)
      : 0;

  return (
    <div className="mx-auto min-h-screen max-w-6xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Back navigation */}
      <Link
        to="/planner"
        className="inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] transition hover:text-[var(--accent)]"
      >
        <ArrowLeft size={17} />
        Back to Planner
      </Link>

      {/* Alerts */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-500">
          <AlertCircle size={18} />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4 text-sm text-emerald-500">
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      {/* Plan header */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="flex min-w-0 gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)]/10 text-[var(--accent)]">
              <Target size={25} />
            </div>

            <div className="min-w-0">
              <h1 className="break-words text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
                {plan.title || "Untitled Plan"}
              </h1>

              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                {goal?.title || "Goal unavailable"}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    statusStyles[plan.status] ||
                    "bg-[var(--surface-secondary)] text-[var(--text-secondary)]"
                  }`}
                >
                  {plan.status}
                </span>

                {goal?.category && (
                  <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs capitalize text-[var(--text-secondary)]">
                    {goal.category}
                  </span>
                )}

                {goal?.priority && (
                  <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs capitalize text-[var(--text-secondary)]">
                    {goal.priority} priority
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* Approve button — only for draft plans */}
            {plan.status === "draft" && (
              <button
                onClick={handleApprove}
                disabled={approving}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {approving ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <Check size={17} />
                )}
                {approving ? "Approving..." : "Approve Plan"}
              </button>
            )}

            {/* Reschedule button — for approved, active and paused plans */}
            {["approved", "active", "paused"].includes(plan.status) && (
              <button
                onClick={openRescheduleModal}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-5 py-3 text-sm font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
              >
                <CalendarClock size={17} />
                Reschedule Plan
              </button>
            )}
          </div>
        </div>

        {goal?.description && (
          <p className="mt-6 border-t border-[var(--border)] pt-5 text-sm leading-6 text-[var(--text-secondary)]">
            {goal.description}
          </p>
        )}

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-[var(--border)] pt-5 sm:grid-cols-4">
          <div>
            <CalendarDays size={17} className="mb-2 text-[var(--text-muted)]" />
            <p className="text-xs text-[var(--text-muted)]">Duration</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {plan.durationDays} days
            </p>
          </div>

          <div>
            <Clock3 size={17} className="mb-2 text-[var(--text-muted)]" />
            <p className="text-xs text-[var(--text-muted)]">
              Daily availability
            </p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {formatMinutes(plan.dailyAvailableMinutes)}
            </p>
          </div>

          <div>
            <ListTodo size={17} className="mb-2 text-[var(--text-muted)]" />
            <p className="text-xs text-[var(--text-muted)]">
              {taskStats.isDraft ? "Proposed tasks" : "Total tasks"}
            </p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {taskStats.total}
            </p>
          </div>

          <div>
            <Sparkles size={17} className="mb-2 text-[var(--text-muted)]" />
            <p className="text-xs text-[var(--text-muted)]">Productive time</p>
            <p className="mt-1 font-semibold text-[var(--text-primary)]">
              {formatMinutes(productiveMinutes)}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--text-muted)]">
          <span>Created: {formatDate(plan.createdAt, timezone)}</span>

          <span>Timezone: {timezone}</span>

          {breakMinutes > 0 && (
            <span>Break time: {formatMinutes(breakMinutes)}</span>
          )}
        </div>
      </section>

      {/* Task progress / proposed tasks */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {taskStats.isDraft ? "Proposed tasks" : "Task progress"}
          </h2>

          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            {taskStats.isDraft
              ? "AI-generated tasks awaiting your approval."
              : "Overview of tasks associated with this plan."}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Total</p>
            <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
              {taskStats.total}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Completed</p>
            <p className="mt-2 text-2xl font-bold text-emerald-500">
              {taskStats.completed}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
            <p className="text-xs text-[var(--text-muted)]">In progress</p>
            <p className="mt-2 text-2xl font-bold text-blue-500">
              {taskStats.inProgress}
            </p>
          </div>

          <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
            <p className="text-xs text-[var(--text-muted)]">Pending</p>
            <p className="mt-2 text-2xl font-bold text-[var(--text-primary)]">
              {taskStats.pending}
            </p>
          </div>
        </div>

        {taskStats.isDraft ? (
          <div className="mt-5 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
            <p className="text-sm font-medium text-amber-500">
              Awaiting approval
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              These tasks will be added to your account when you approve this
              plan.
            </p>
          </div>
        ) : taskStats.total > 0 ? (
          <div className="mt-5">
            <div className="mb-2 flex justify-between text-xs text-[var(--text-secondary)]">
              <span>Completion</span>
              <span>{completionPercentage}%</span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-secondary)]">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{
                  width: `${completionPercentage}%`,
                }}
              />
            </div>
          </div>
        ) : (
          <p className="mt-5 text-sm text-[var(--text-muted)]">
            No persisted tasks are available in this plan.
          </p>
        )}

        {/* Task list */}
        {displayedTasks.length > 0 && (
          <div className="mt-6 space-y-3">
            {displayedTasks.map((task) => {
              const completed = task.status === "completed";
              const inProgress = task.status === "in_progress";

              return (
                <div
                  key={task._id}
                  className="flex items-start gap-3 border-b border-[var(--border)] pb-3 last:border-0 last:pb-0"
                >
                  <div className="mt-0.5">
                    {completed ? (
                      <CheckCircle2 size={19} className="text-emerald-500" />
                    ) : inProgress ? (
                      <CircleDot size={19} className="text-blue-500" />
                    ) : (
                      <Circle size={19} className="text-[var(--text-muted)]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[var(--text-primary)]">
                      {task.title}
                    </p>

                    {task.description && (
                      <p className="mt-1 text-xs leading-5 text-[var(--text-secondary)]">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-[var(--text-muted)]">
                      <span>{formatMinutes(task.estimatedDuration)}</span>

                      {task.priority && (
                        <span className="capitalize">
                          {task.priority} priority
                        </span>
                      )}

                      {!taskStats.isDraft && task.status && (
                        <span
                          className={`capitalize ${
                            taskStatusStyles[task.status] || ""
                          }`}
                        >
                          {task.status.replace("_", " ")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Daily schedule */}
      <section className="space-y-5">
        <div>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">
            Daily schedule
          </h2>

          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Your planned tasks and breaks, organized by date.
          </p>
        </div>

        {scheduleGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
            <CalendarDays
              size={30}
              className="mx-auto mb-3 text-[var(--text-muted)]"
            />

            <p className="font-semibold text-[var(--text-primary)]">
              No schedule available
            </p>

            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              This plan does not contain any scheduled items yet.
            </p>
          </div>
        ) : (
          scheduleGroups.map((group, index) => (
            <div
              key={group.date}
              className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">
                    {group.label}
                  </p>

                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Day {index + 1}
                  </p>
                </div>

                <span className="rounded-full bg-[var(--surface-secondary)] px-3 py-1 text-xs text-[var(--text-secondary)]">
                  {group.items.length} items
                </span>
              </div>

              <div className="space-y-3 p-4 sm:p-5">
                {group.items.map((item, itemIndex) => (
                  <ScheduleItem
                    key={item._id || `${group.date}-${itemIndex}`}
                    item={item}
                    timezone={timezone}
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </section>
      {/* Reschedule Modal */}
      {showRescheduleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !rescheduling) {
              setShowRescheduleModal(false);
            }
          }}
        >
          <div className="my-auto w-full max-w-lg rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--border)] p-5">
              <div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">
                  Reschedule Plan
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Update your availability and regenerate the remaining
                  schedule.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowRescheduleModal(false)}
                disabled={rescheduling}
                className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
                aria-label="Close reschedule modal"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleReschedule} className="space-y-5 p-5">
              {/* Duration */}
              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
                  Plan duration (days)
                </label>

                <input
                  type="number"
                  min="1"
                  max="365"
                  required
                  value={rescheduleForm.durationDays}
                  onChange={(event) =>
                    handleRescheduleChange("durationDays", event.target.value)
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              {/* Daily availability */}
              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
                  Daily available minutes
                </label>

                <input
                  type="number"
                  min="15"
                  max="1440"
                  required
                  value={rescheduleForm.dailyAvailableMinutes}
                  onChange={(event) =>
                    handleRescheduleChange(
                      "dailyAvailableMinutes",
                      event.target.value,
                    )
                  }
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />

                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Current availability:{" "}
                  {formatMinutes(Number(rescheduleForm.dailyAvailableMinutes))}
                </p>
              </div>

              {/* Working days */}
              <div>
                <label className="mb-3 block text-sm font-medium text-[var(--text-primary)]">
                  Working days
                </label>

                <div className="grid grid-cols-7 gap-2">
                  {[
                    { label: "Sun", value: 0 },
                    { label: "Mon", value: 1 },
                    { label: "Tue", value: 2 },
                    { label: "Wed", value: 3 },
                    { label: "Thu", value: 4 },
                    { label: "Fri", value: 5 },
                    { label: "Sat", value: 6 },
                  ].map((day) => {
                    const selected = rescheduleForm.workingDays.includes(
                      day.value,
                    );

                    return (
                      <button
                        key={day.value}
                        type="button"
                        onClick={() => toggleWorkingDay(day.value)}
                        className={`rounded-lg border py-2 text-xs font-semibold transition ${
                          selected
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--border)] bg-[var(--surface-secondary)] text-[var(--text-secondary)] hover:border-[var(--accent)]"
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-2 text-xs text-[var(--text-muted)]">
                  {rescheduleForm.workingDays.length} of 7 days selected
                </p>
              </div>

              {/* Timezone */}
              <div>
                <label className="mb-2 block text-sm font-medium text-[var(--text-primary)]">
                  Timezone
                </label>

                <input
                  type="text"
                  required
                  value={rescheduleForm.timezone}
                  onChange={(event) =>
                    handleRescheduleChange("timezone", event.target.value)
                  }
                  placeholder="Asia/Kolkata"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
                />
              </div>

              {/* Warning */}
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3">
                <p className="text-xs leading-5 text-[var(--text-secondary)]">
                  Completed and active sessions will be preserved. Remaining
                  tasks will be rescheduled using your updated availability.
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowRescheduleModal(false)}
                  disabled={rescheduling}
                  className="rounded-xl border border-[var(--border)] px-5 py-3 text-sm font-semibold text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={rescheduling}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {rescheduling ? (
                    <Loader2 size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}

                  {rescheduling ? "Rescheduling..." : "Save and Reschedule"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default PlanDetails;
