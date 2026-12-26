
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import {
  ArrowLeft,
  Target,
  CalendarDays,
  Clock3,
  CheckCircle2,
  Circle,
  Loader2,
  AlertCircle,
  RefreshCw,
  Zap,
  Flag,
  ListTodo,
  CalendarClock,
  Trash2,
  X,
  AlertTriangle,
} from "lucide-react";

const categoryStyles = {
  career: "bg-blue-400/10 text-blue-500",
  education: "bg-cyan-400/10 text-cyan-500",
  personal: "bg-violet-400/10 text-violet-500",
  health: "bg-emerald-400/10 text-emerald-500",
  finance: "bg-amber-400/10 text-amber-500",
  other: "bg-slate-400/10 text-slate-500",
};

const priorityStyles = {
  urgent: "bg-red-400/10 text-red-500",
  high: "bg-orange-400/10 text-orange-500",
  medium: "bg-amber-400/10 text-amber-500",
  low: "bg-slate-400/10 text-slate-500",
};

const statusStyles = {
  todo: "bg-slate-400/10 text-slate-500",
  in_progress: "bg-blue-400/10 text-blue-500",
  completed: "bg-emerald-400/10 text-emerald-500",
  cancelled: "bg-red-400/10 text-red-500",
};

const formatDate = (date) => {
  if (!date) return "No deadline";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
};

const formatDuration = (minutes = 0) => {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
};

const formatStatus = (status = "") => {
  return status.replaceAll("_", " ");
};

function GoalDetails() {
  const { goalId } = useParams();
  const navigate = useNavigate();

  const [goal, setGoal] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const fetchGoalDetails = async () => {
    try {
      setLoading(true);
      setError("");

      const [goalResponse, tasksResponse, plansResponse] =
        await Promise.all([
          api.get(`/goals/${goalId}`),
          api.get(`/tasks/goal/${goalId}`),
          api.get("/planner"),
        ]);

      setGoal(goalResponse.data.goal);
      setTasks(tasksResponse.data.tasks || []);

      const allPlans = plansResponse.data.plans || [];

      const relatedPlans = allPlans.filter(
        (plan) =>
          String(plan.goal?._id || plan.goal) === String(goalId)
      );

      setPlans(relatedPlans);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load goal details. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoalDetails();
  }, [goalId]);

  const handleDeleteGoal = async () => {
    try {
      setDeleting(true);
      setDeleteError("");

      await api.delete(`/goals/${goalId}`);

      setShowDeleteModal(false);

      navigate("/goals", {
        replace: true,
        state: {
          message: "Goal and associated tasks deleted successfully.",
        },
      });
    } catch (err) {
      setDeleteError(
        err.response?.data?.message ||
          "Unable to delete goal. Please try again."
      );
    } finally {
      setDeleting(false);
    }
  };

  const taskStats = useMemo(() => {
    const completed = tasks.filter(
      (task) => task.status === "completed"
    ).length;

    const inProgress = tasks.filter(
      (task) => task.status === "in_progress"
    ).length;

    const pending = tasks.filter(
      (task) => task.status === "todo"
    ).length;

    const cancelled = tasks.filter(
      (task) => task.status === "cancelled"
    ).length;

    const total = tasks.length;

    const progress =
      total > 0 ? Math.round((completed / total) * 100) : 0;

    const estimatedMinutes = tasks.reduce(
      (totalMinutes, task) =>
        totalMinutes + (task.estimatedDuration || 0),
      0
    );

    const actualMinutes = tasks.reduce(
      (totalMinutes, task) =>
        totalMinutes + (task.actualDuration || 0),
      0
    );

    return {
      total,
      completed,
      inProgress,
      pending,
      cancelled,
      progress,
      estimatedMinutes,
      actualMinutes,
    };
  }, [tasks]);

  const cardClass =
    "rounded-2xl border border-[var(--border)] bg-[var(--surface)]";

  const mutedText = "text-[var(--text-muted)]";
  const secondaryText = "text-[var(--text-secondary)]";
  const primaryText = "text-[var(--text-primary)]";

  if (loading) {
    return (
      <div className={`flex min-h-[60vh] flex-col items-center justify-center gap-4 ${secondaryText}`}>
        <Loader2
          size={32}
          className="animate-spin text-violet-500"
        />
        <p className="text-sm">Loading goal details...</p>
      </div>
    );
  }

  if (error || !goal) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center text-center">
        <div className="rounded-2xl bg-red-400/10 p-4">
          <AlertCircle size={28} className="text-red-500" />
        </div>

        <h2 className={`mt-5 text-xl font-bold ${primaryText}`}>
          Unable to load goal
        </h2>

        <p className={`mt-2 text-sm ${secondaryText}`}>
          {error || "The requested goal could not be found."}
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            onClick={fetchGoalDetails}
            className="flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-medium text-white hover:bg-violet-500"
          >
            <RefreshCw size={15} />
            Retry
          </button>

          <Link
            to="/goals"
            className={`rounded-xl border border-[var(--border)] px-5 py-3 text-sm ${secondaryText} hover:bg-[var(--surface-secondary)]`}
          >
            Back to goals
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <section>
        <Link
          to="/goals"
          className={`mb-6 inline-flex items-center gap-2 text-sm ${secondaryText} transition hover:text-violet-500`}
        >
          <ArrowLeft size={16} />
          Back to goals
        </Link>

        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="flex min-w-0 items-start gap-4">
            <div className="shrink-0 rounded-2xl bg-violet-500/10 p-3 sm:p-4">
              <Target size={26} className="text-violet-500" />
            </div>

            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize ${
                    categoryStyles[goal.category] ||
                    categoryStyles.other
                  }`}
                >
                  {goal.category}
                </span>

                <span
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize ${
                    priorityStyles[goal.priority] ||
                    priorityStyles.low
                  }`}
                >
                  {goal.priority} priority
                </span>

                <span className={`rounded-lg bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-medium capitalize ${secondaryText}`}>
                  {goal.status}
                </span>
              </div>

              <h1 className={`break-words text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl ${primaryText}`}>
                {goal.title}
              </h1>

              <p className={`mt-3 max-w-2xl text-sm leading-relaxed ${secondaryText}`}>
                {goal.description || "No description provided."}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                setDeleteError("");
                setShowDeleteModal(true);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-[var(--surface)] px-4 py-3 text-sm font-medium text-red-500 transition hover:border-red-500/40 hover:bg-red-500/10"
            >
              <Trash2 size={16} />
              Delete goal
            </button>

            <Link
              to={`/goals/${goalId}/edit`}
              className={`inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-sm font-medium ${primaryText} transition hover:border-violet-500/30 hover:text-violet-500`}
            >
              Edit goal
            </Link>
          </div>
        </div>
      </section>

      {/* Progress */}
      <section className="rounded-3xl border border-violet-500/20 bg-gradient-to-br from-violet-500/15 via-[var(--surface)] to-[var(--surface-secondary)] p-5 sm:p-7">
        <div className="grid gap-7 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-violet-500">
              <Zap size={17} />
              Goal progress
            </div>

            <h2 className={`text-xl font-bold sm:text-2xl ${primaryText}`}>
              {tasks.length === 0
                ? "Ready to get started?"
                : taskStats.progress === 100
                  ? "Goal tasks completed!"
                  : "Keep moving forward!"}
            </h2>

            <p className={`mt-2 max-w-lg text-sm ${secondaryText}`}>
              {tasks.length === 0
                ? "Create tasks for this goal or generate a plan to get started."
                : `${taskStats.completed} of ${taskStats.total} tasks completed.`}
            </p>

            <div className="mt-6 flex flex-wrap gap-6">
              <div>
                <p className={`text-2xl font-bold ${primaryText}`}>
                  {taskStats.completed}
                </p>
                <p className={`mt-1 text-xs ${secondaryText}`}>
                  Completed
                </p>
              </div>

              <div>
                <p className={`text-2xl font-bold ${primaryText}`}>
                  {taskStats.inProgress}
                </p>
                <p className={`mt-1 text-xs ${secondaryText}`}>
                  In progress
                </p>
              </div>

              <div>
                <p className={`text-2xl font-bold ${primaryText}`}>
                  {taskStats.pending}
                </p>
                <p className={`mt-1 text-xs ${secondaryText}`}>
                  To do
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center">
            <div
              className="relative flex h-36 w-36 items-center justify-center rounded-full sm:h-44 sm:w-44"
              style={{
                background: `conic-gradient(#a78bfa ${taskStats.progress * 3.6}deg, var(--border) 0deg)`,
              }}
            >
              <div className="flex h-[calc(100%-12px)] w-[calc(100%-12px)] flex-col items-center justify-center rounded-full bg-[var(--surface)]">
                <span className={`text-3xl font-bold ${primaryText}`}>
                  {taskStats.progress}%
                </span>
                <span className={`mt-1 text-xs ${secondaryText}`}>
                  Completed
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total tasks",
            value: taskStats.total,
            icon: ListTodo,
            color: "text-violet-500",
            bg: "bg-violet-500/10",
          },
          {
            label: "Estimated effort",
            value: formatDuration(taskStats.estimatedMinutes),
            icon: Clock3,
            color: "text-blue-500",
            bg: "bg-blue-500/10",
          },
          {
            label: "Actual focus time",
            value: formatDuration(taskStats.actualMinutes),
            icon: Zap,
            color: "text-emerald-500",
            bg: "bg-emerald-500/10",
          },
          {
            label: "Related plans",
            value: plans.length,
            icon: CalendarClock,
            color: "text-orange-500",
            bg: "bg-orange-500/10",
          },
        ].map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className={`${cardClass} p-5 transition-colors`}
            >
              <div className={`mb-4 inline-flex rounded-xl p-2.5 ${stat.bg}`}>
                <Icon size={20} className={stat.color} />
              </div>

              <p className={`text-sm ${secondaryText}`}>
                {stat.label}
              </p>

              <p className={`mt-1 break-words text-2xl font-bold ${primaryText}`}>
                {stat.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* Goal Details and Tasks */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.5fr]">
        {/* Goal Information */}
        <div className={`${cardClass} p-5 sm:p-6`}>
          <h2 className={`text-lg font-bold ${primaryText}`}>
            Goal information
          </h2>

          <div className="mt-6 space-y-5">
            <div className="flex items-start gap-3">
              <CalendarDays size={18} className={`mt-0.5 ${mutedText}`} />
              <div>
                <p className={`text-xs ${mutedText}`}>Deadline</p>
                <p className={`mt-1 text-sm font-medium ${primaryText}`}>
                  {formatDate(goal.deadline)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Clock3 size={18} className={`mt-0.5 ${mutedText}`} />
              <div>
                <p className={`text-xs ${mutedText}`}>Created on</p>
                <p className={`mt-1 text-sm font-medium ${primaryText}`}>
                  {formatDate(goal.createdAt)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Flag size={18} className={`mt-0.5 ${mutedText}`} />
              <div>
                <p className={`text-xs ${mutedText}`}>Priority</p>
                <p className={`mt-1 text-sm font-medium capitalize ${primaryText}`}>
                  {goal.priority}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-7 border-t border-[var(--border)] pt-5">
            <h3 className={`text-sm font-semibold ${primaryText}`}>
              Task breakdown
            </h3>

            <div className="mt-4 space-y-3">
              {[
                {
                  label: "Completed",
                  value: taskStats.completed,
                  color: "bg-emerald-500",
                },
                {
                  label: "In progress",
                  value: taskStats.inProgress,
                  color: "bg-blue-500",
                },
                {
                  label: "To do",
                  value: taskStats.pending,
                  color: "bg-slate-500",
                },
                {
                  label: "Cancelled",
                  value: taskStats.cancelled,
                  color: "bg-red-500",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between text-xs"
                >
                  <div className={`flex items-center gap-2 ${secondaryText}`}>
                    <span className={`h-2 w-2 rounded-full ${item.color}`} />
                    {item.label}
                  </div>

                  <span className={`font-medium ${primaryText}`}>
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Tasks */}
        <div className={`${cardClass} p-5 sm:p-6`}>
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <h2 className={`text-lg font-bold ${primaryText}`}>
                Tasks
              </h2>
              <p className={`mt-1 text-xs ${mutedText}`}>
                Actions linked to this goal
              </p>
            </div>

            <span className="rounded-lg bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-500">
              {tasks.length} tasks
            </span>
          </div>

          {tasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-12 text-center">
              <ListTodo size={28} className={`mx-auto ${mutedText}`} />
              <p className={`mt-3 text-sm font-medium ${primaryText}`}>
                No tasks yet
              </p>
              <p className={`mt-1 text-xs ${mutedText}`}>
                Generate a plan to break this goal into tasks.
              </p>
              <Link
                to="/planner"
                className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-violet-500 hover:text-violet-400"
              >
                Open planner
                <ArrowLeft size={14} className="rotate-180" />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {tasks.map((task) => (
                <div
                  key={task._id}
                  className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    {task.status === "completed" ? (
                      <CheckCircle2
                        size={19}
                        className="mt-0.5 shrink-0 text-emerald-500"
                      />
                    ) : (
                      <Circle
                        size={19}
                        className={`mt-0.5 shrink-0 ${mutedText}`}
                      />
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <p
                          className={`break-words text-sm font-medium ${
                            task.status === "completed"
                              ? `${mutedText} line-through`
                              : primaryText
                          }`}
                        >
                          {task.title}
                        </p>

                        <span
                          className={`w-fit shrink-0 rounded-lg px-2.5 py-1 text-[10px] font-medium capitalize ${
                            statusStyles[task.status] || statusStyles.todo
                          }`}
                        >
                          {formatStatus(task.status)}
                        </span>
                      </div>

                      {task.description && (
                        <p className={`mt-2 text-xs leading-relaxed ${secondaryText}`}>
                          {task.description}
                        </p>
                      )}

                      <div className={`mt-3 flex flex-wrap items-center gap-3 text-xs ${mutedText}`}>
                        <span className="flex items-center gap-1">
                          <Clock3 size={12} />
                          {formatDuration(task.estimatedDuration || 0)}
                        </span>

                        <span
                          className={`rounded-md px-2 py-1 capitalize ${
                            priorityStyles[task.priority] || priorityStyles.low
                          }`}
                        >
                          {task.priority}
                        </span>

                        {task.dueDate && (
                          <span className="flex items-center gap-1">
                            <CalendarDays size={12} />
                            {formatDate(task.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Related Plans */}
      <section className={`${cardClass} p-5 sm:p-6`}>
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <h2 className={`text-lg font-bold ${primaryText}`}>
              Related plans
            </h2>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Plans created for this goal
            </p>
          </div>

          <Link
            to="/planner"
            className="flex items-center gap-1 text-xs font-medium text-violet-500 hover:text-violet-400"
          >
            Open planner
            <ArrowLeft size={14} className="rotate-180" />
          </Link>
        </div>

        {plans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-10 text-center">
            <CalendarClock size={27} className={`mx-auto ${mutedText}`} />
            <p className={`mt-3 text-sm font-medium ${primaryText}`}>
              No plans created yet
            </p>
            <p className={`mt-1 text-xs ${mutedText}`}>
              Create a plan to organize your tasks and schedule.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {plans.map((plan) => (
              <div
                key={plan._id}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={`break-words text-sm font-semibold ${primaryText}`}>
                      {plan.title}
                    </p>
                    <p className={`mt-1 text-xs ${mutedText}`}>
                      {plan.durationDays} days · {plan.dailyAvailableMinutes} min/day
                    </p>
                  </div>

                  <span className="shrink-0 rounded-lg bg-violet-500/10 px-2.5 py-1 text-[10px] capitalize text-violet-500">
                    {plan.status}
                  </span>
                </div>

                <div className={`mt-4 flex flex-wrap gap-4 text-xs ${mutedText}`}>
                  <span>{plan.tasks?.length || 0} tasks</span>
                  <span>
                    {formatDuration(plan.totalProductiveMinutes || 0)} planned
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !deleting
            ) {
              setShowDeleteModal(false);
              setDeleteError("");
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-goal-title"
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div className="rounded-xl bg-red-500/10 p-3">
                <AlertTriangle size={23} className="text-red-500" />
              </div>

              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteError("");
                }}
                className={`rounded-lg p-2 ${secondaryText} transition hover:bg-[var(--surface-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50`}
                aria-label="Close dialog"
              >
                <X size={19} />
              </button>
            </div>

            <h2
              id="delete-goal-title"
              className={`mt-5 text-xl font-bold ${primaryText}`}
            >
              Delete this goal?
            </h2>

            <p className={`mt-2 text-sm leading-relaxed ${secondaryText}`}>
              You're about to delete{" "}
              <span className={`font-semibold ${primaryText}`}>
                {goal.title}
              </span>
              . All tasks associated with this goal will also be deleted.
              This action cannot be undone.
            </p>

            {deleteError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                <AlertCircle
                  size={17}
                  className="mt-0.5 shrink-0 text-red-500"
                />
                <p className="text-sm text-red-500">{deleteError}</p>
              </div>
            )}

            <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteError("");
                }}
                className={`rounded-xl border border-[var(--border)] px-5 py-3 text-sm font-medium ${secondaryText} transition hover:bg-[var(--surface-secondary)] disabled:opacity-50`}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteGoal}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deleting ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Deleting...
                  </>
                ) : (
                  <>
                    <Trash2 size={16} />
                    Delete permanently
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GoalDetails;
