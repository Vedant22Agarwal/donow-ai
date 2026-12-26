import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";

import {
  ArrowUpRight,
  ArrowRight,
  Flame,
  Clock3,
  CheckCircle2,
  Target,
  Play,
  CalendarDays,
  Sparkles,
  Zap,
  Circle,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

const TIMEZONE = "Asia/Kolkata";

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

const formatTime = (date) => {
  if (!date) return "Not scheduled";

  return new Date(date).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: TIMEZONE,
  });
};

const formatDuration = (minutes = 0) => {
  if (minutes < 60) return `${minutes} min`;

  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;

  return remaining ? `${hours}h ${remaining}m` : `${hours}h`;
};

const getLocalDateKey = (date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

const getPriorityClass = (priority) => {
  switch (priority?.toLowerCase()) {
    case "urgent":
      return "bg-red-500/10 text-red-500";
    case "high":
      return "bg-orange-500/10 text-orange-500";
    case "medium":
      return "bg-amber-500/10 text-amber-600";
    default:
      return "bg-slate-500/10 text-slate-500";
  }
};

// ---------------------------------------------
// FETCH ALL GOALS
// ---------------------------------------------

const fetchAllGoals = async () => {
  const firstResponse = await api.get("/goals", {
    params: { page: 1, limit: 100 },
  });

  const firstData = firstResponse.data;
  const allGoals = [...(firstData.goals || [])];
  const totalPages = firstData.pagination?.totalPages || 1;

  if (totalPages > 1) {
    const remainingResponses = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) =>
        api.get("/goals", {
          params: { page: index + 2, limit: 100 },
        }),
      ),
    );

    remainingResponses.forEach((response) => {
      allGoals.push(...(response.data.goals || []));
    });
  }

  return allGoals;
};

// ---------------------------------------------
// FETCH ALL PLANS
// ---------------------------------------------

const fetchAllPlans = async () => {
  const firstResponse = await api.get("/planner", {
    params: { page: 1, limit: 100 },
  });

  const firstData = firstResponse.data;
  const allPlans = [...(firstData.plans || [])];
  const totalPages = firstData.pagination?.totalPages || 1;

  if (totalPages > 1) {
    const remainingResponses = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) =>
        api.get("/planner", {
          params: { page: index + 2, limit: 100 },
        }),
      ),
    );

    remainingResponses.forEach((response) => {
      allPlans.push(...(response.data.plans || []));
    });
  }

  return allPlans;
};

// ---------------------------------------------
// DASHBOARD
// ---------------------------------------------

function Dashboard() {
  const [goals, setGoals] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [plans, setPlans] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // ---------------------------------------------
  // FETCH DASHBOARD DATA
  // ---------------------------------------------

  const fetchDashboardData = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);

    setError("");

    try {
      const results = await Promise.allSettled([
        fetchAllGoals(),
        api.get("/tasks"),
        fetchAllPlans(),
      ]);

      const [goalsResult, tasksResult, plansResult] = results;
      const failures = [];

      if (goalsResult.status === "fulfilled") {
        setGoals(goalsResult.value);
      } else {
        setGoals([]);
        failures.push("goals");
        console.error("Dashboard goals error:", goalsResult.reason);
      }

      if (tasksResult.status === "fulfilled") {
        setTasks(tasksResult.value.data.tasks || []);
      } else {
        setTasks([]);
        failures.push("tasks");
        console.error("Dashboard tasks error:", tasksResult.reason);
      }

      if (plansResult.status === "fulfilled") {
        setPlans(plansResult.value);
      } else {
        setPlans([]);
        failures.push("planner");
        console.error("Dashboard planner error:", plansResult.reason);
      }

      if (failures.length === 3) {
        setError(
          "Unable to load dashboard data. Please check your connection and try again.",
        );
      } else if (failures.length > 0) {
        setError(
          `Some dashboard data could not be loaded: ${failures.join(", ")}.`,
        );
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err);
      setError("Unable to refresh dashboard data.");
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  // ---------------------------------------------
  // INITIAL LOAD + AUTOMATIC REFRESH
  // ---------------------------------------------

  useEffect(() => {
    fetchDashboardData();

    let refreshTimeout;

    const refreshDashboard = () => {
      clearTimeout(refreshTimeout);

      // Debounce multiple events occurring together.
      refreshTimeout = setTimeout(() => {
        fetchDashboardData(false);
      }, 300);
    };

    window.addEventListener("donow:focus-updated", refreshDashboard);
    window.addEventListener("focus", refreshDashboard);

    return () => {
      clearTimeout(refreshTimeout);

      window.removeEventListener(
        "donow:focus-updated",
        refreshDashboard,
      );

      window.removeEventListener("focus", refreshDashboard);
    };
  }, [fetchDashboardData]);

  // ---------------------------------------------
  // CURRENT DATE AND TIME
  // ---------------------------------------------

  const now = new Date();
  const today = getLocalDateKey(now);
  const currentTime = now.getTime();

  // ---------------------------------------------
  // TODAY'S TASKS
  // ---------------------------------------------

  const todayTasks = useMemo(() => {
    return tasks
      .filter((task) => {
        if (!task.scheduledAt) return false;
        if (task.status === "cancelled") return false;

        return getLocalDateKey(new Date(task.scheduledAt)) === today;
      })
      .sort(
        (a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt),
      );
  }, [tasks, today]);

  // ---------------------------------------------
  // TODAY'S UPCOMING SCHEDULE
  // ---------------------------------------------

  const todaySchedule = useMemo(() => {
    return plans
      .filter((plan) => ["approved", "active"].includes(plan.status))
      .flatMap((plan) =>
        (plan.schedule || []).map((item) => ({
          ...item,
          planTitle: plan.title,
          planId: plan._id,
        })),
      )
      .filter((item) => {
        if (!item.scheduledAt) return false;

        const scheduledDate = new Date(item.scheduledAt);

        if (Number.isNaN(scheduledDate.getTime())) return false;

        const isToday = getLocalDateKey(scheduledDate) === today;
        const isActive = item.status === "active";
        const isUpcoming = scheduledDate.getTime() >= currentTime;
        const isPending = !["completed", "cancelled"].includes(item.status);

        return isToday && isPending && (isUpcoming || isActive);
      })
      .sort((a, b) => {
        if (a.status === "active" && b.status !== "active") return -1;
        if (b.status === "active" && a.status !== "active") return 1;

        return new Date(a.scheduledAt) - new Date(b.scheduledAt);
      })
      .slice(0, 5);
  }, [plans, today, currentTime]);

  // ---------------------------------------------
  // TASK STATISTICS
  // ---------------------------------------------

  const activeTasks = tasks.filter(
    (task) => task.status !== "cancelled",
  );

  const completedTasks = activeTasks.filter(
    (task) => task.status === "completed",
  ).length;

  const inProgressTasks = activeTasks.filter(
    (task) => task.status === "in_progress",
  ).length;

  const pendingTasks = activeTasks.filter(
    (task) => task.status === "todo",
  ).length;

  const totalTasks = activeTasks.length;

  const progress =
    totalTasks > 0
      ? Math.round((completedTasks / totalTasks) * 100)
      : 0;

  // ---------------------------------------------
  // GOAL STATISTICS
  // ---------------------------------------------

  const activeGoals = goals.filter(
    (goal) => goal.status === "active",
  ).length;

  // ---------------------------------------------
  // TODAY STATISTICS
  // ---------------------------------------------

  const todayCompletedTasks = todayTasks.filter(
    (task) => task.status === "completed",
  ).length;

  const todayPendingTasks = todayTasks.filter(
    (task) => task.status !== "completed",
  ).length;

  // ---------------------------------------------
  // DASHBOARD STAT CARDS
  // ---------------------------------------------

  const stats = [
    {
      label: "Tasks completed",
      value: completedTasks,
      suffix: `/ ${totalTasks}`,
      description: `${pendingTasks} tasks pending`,
      icon: CheckCircle2,
      color: "text-emerald-500",
      bg: "bg-emerald-500/10",
    },
    {
      label: "Due today",
      value: todayTasks.length,
      suffix: "tasks",
      description: `${todayPendingTasks} remaining today`,
      icon: CalendarDays,
      color: "text-violet-500",
      bg: "bg-violet-500/10",
    },
    {
      label: "In progress",
      value: inProgressTasks,
      suffix: "tasks",
      description: "Currently being worked on",
      icon: Flame,
      color: "text-orange-500",
      bg: "bg-orange-500/10",
    },
    {
      label: "Active goals",
      value: activeGoals,
      suffix: "goals",
      description: "Goals you're working towards",
      icon: Target,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
    },
  ];

  // ---------------------------------------------
  // GREETING
  // ---------------------------------------------

  const todayFormatted = now.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: TIMEZONE,
  });

  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hour12: false,
      timeZone: TIMEZONE,
    }).format(now),
  );

  const greeting =
    hour < 12
      ? "Good morning!"
      : hour < 17
        ? "Good afternoon!"
        : "Good evening!";

  // ---------------------------------------------
  // LOADING STATE
  // ---------------------------------------------

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-[var(--text-secondary)]">
        <Loader2 size={32} className="animate-spin text-violet-500" />
        <p className="text-sm">
          Loading your productivity dashboard...
        </p>
      </div>
    );
  }

  // ---------------------------------------------
  // DASHBOARD UI
  // ---------------------------------------------

  return (
    <div className="space-y-8 text-[var(--text-primary)]">
      {/* HEADER */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-violet-500">
            <Sparkles size={16} />
            Your productivity workspace
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
            {greeting}
          </h1>

          <p className="mt-2 text-sm text-[var(--text-secondary)] sm:text-base">
            Ready to turn your intentions into actions?
          </p>

          <p className="mt-1 text-xs text-[var(--text-muted)]">
            {todayFormatted}
          </p>
        </div>

        <Link
          to="/focus"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition hover:bg-violet-500"
        >
          <Play size={17} fill="currentColor" />
          Start Focus
          <ArrowUpRight size={16} />
        </Link>
      </section>

      {/* API ERROR */}
      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle
              size={19}
              className="mt-0.5 shrink-0 text-amber-500"
            />

            <p className="text-sm text-amber-600 dark:text-amber-300">
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() => fetchDashboardData()}
            className="flex items-center gap-2 text-sm text-amber-600 transition hover:text-amber-500 dark:text-amber-300"
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* DAILY PROGRESS */}
      <section className="relative overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-br from-violet-100 via-white to-indigo-100 p-5 text-slate-900 dark:from-[#211b46] dark:via-[#171a35] dark:to-[#11182b] dark:text-white sm:p-7 lg:p-8">
        <div className="pointer-events-none absolute -right-20 -top-28 h-64 w-64 rounded-full bg-violet-500/10 blur-3xl" />

        <div className="relative grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <div className="mb-3 flex items-center gap-2 text-sm font-medium text-violet-600 dark:text-violet-300">
              <Zap size={17} />
              Task overview
            </div>

            <h2 className="text-xl font-bold sm:text-2xl">
              {totalTasks === 0
                ? "Ready to get started?"
                : completedTasks === totalTasks
                  ? "Amazing work! All tasks completed."
                  : "You're making progress!"}
            </h2>

            <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              {totalTasks === 0
                ? "Create your first goal and let DoNow AI help you turn it into actionable tasks."
                : "Every completed task brings you one step closer to your goals. Stay consistent and keep moving forward."}
            </p>

            <div className="mt-6 flex flex-wrap gap-6">
              <div>
                <p className="text-2xl font-bold">{completedTasks}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Completed
                </p>
              </div>

              <div>
                <p className="text-2xl font-bold">
                  {inProgressTasks + pendingTasks}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Remaining
                </p>
              </div>

              <div>
                <p className="text-2xl font-bold">{progress}%</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Progress
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-center">
            <div
              className="relative flex h-36 w-36 items-center justify-center rounded-full sm:h-44 sm:w-44"
              style={{
                background: `conic-gradient(#8b5cf6 ${progress * 3.6}deg, rgba(148,163,184,0.2) 0deg)`,
              }}
            >
              <div className="flex h-[calc(100%-12px)] w-[calc(100%-12px)] flex-col items-center justify-center rounded-full bg-white dark:bg-[#171a35]">
                <span className="text-3xl font-bold text-slate-900 dark:text-white">
                  {progress}%
                </span>
                <span className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Completed
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STATISTICS */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition hover:border-violet-500/30"
            >
              <div className="flex items-center justify-between">
                <div className={`rounded-xl p-2.5 ${stat.bg}`}>
                  <Icon size={20} className={stat.color} />
                </div>
              </div>

              <p className="mt-5 text-sm text-[var(--text-secondary)]">
                {stat.label}
              </p>

              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-2xl font-bold">{stat.value}</span>
                <span className="text-xs text-[var(--text-muted)]">
                  {stat.suffix}
                </span>
              </div>

              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {stat.description}
              </p>
            </div>
          );
        })}
      </section>

      {/* TASKS AND SCHEDULE */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* TODAY'S TASKS */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-6 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Today's tasks</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                {todayCompletedTasks} of {todayTasks.length} completed today
              </p>
            </div>

            <Link
              to="/goals"
              className="flex shrink-0 items-center gap-1 text-xs font-medium text-violet-500 hover:text-violet-400"
            >
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {todayTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-10 text-center">
              <CalendarDays
                size={28}
                className="mx-auto text-[var(--text-muted)]"
              />

              <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                No tasks scheduled for today
              </p>

              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Your next step is to create a plan.
              </p>

              <Link
                to="/planner"
                className="mt-4 inline-flex items-center gap-2 text-xs font-medium text-violet-500 hover:text-violet-400"
              >
                Open planner <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {todayTasks.map((task) => {
                const completed = task.status === "completed";

                return (
                  <div
                    key={task._id}
                    className="flex flex-col gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      {completed ? (
                        <CheckCircle2
                          size={20}
                          className="mt-0.5 shrink-0 text-emerald-500"
                        />
                      ) : (
                        <Circle
                          size={20}
                          className="mt-0.5 shrink-0 text-[var(--text-muted)]"
                        />
                      )}

                      <div className="min-w-0">
                        <p
                          className={`break-words text-sm font-medium ${
                            completed
                              ? "text-[var(--text-muted)] line-through"
                              : "text-[var(--text-primary)]"
                          }`}
                        >
                          {task.title}
                        </p>

                        <p className="mt-1 text-xs text-[var(--text-secondary)]">
                          {task.goal?.title || "Personal task"}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                          <span className="flex items-center gap-1">
                            <Clock3 size={12} />
                            {formatTime(task.scheduledAt)}
                          </span>

                          <span>
                            {formatDuration(task.estimatedDuration || 0)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`w-fit shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize ${getPriorityClass(task.priority)}`}
                    >
                      {task.priority || "Normal"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* UPCOMING SCHEDULE */}
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold">Upcoming schedule</h2>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Your planned sessions today
              </p>
            </div>

            <Link
              to="/planner"
              className="rounded-lg p-2 text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)] hover:text-violet-500"
              aria-label="Open planner"
            >
              <CalendarDays size={19} />
            </Link>
          </div>

          {todaySchedule.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-10 text-center">
              <Clock3
                size={28}
                className="mx-auto text-[var(--text-muted)]"
              />

              <p className="mt-3 text-sm font-medium text-[var(--text-primary)]">
                No upcoming sessions
              </p>

              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Your schedule is clear for now.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {todaySchedule.map((item) => (
                <div
                  key={`${item.planId}-${item._id}`}
                  className="flex gap-3"
                >
                  <div className="w-20 shrink-0 pt-1 text-xs text-[var(--text-muted)]">
                    {formatTime(item.scheduledAt)}
                  </div>

                  <div
                    className={`relative min-w-0 flex-1 rounded-xl border p-3 ${
                      item.type === "task"
                        ? "border-violet-500/20 bg-violet-500/5"
                        : "border-[var(--border)] bg-[var(--surface-secondary)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="break-words text-sm font-medium text-[var(--text-primary)]">
                        {item.title}
                      </p>

                      {item.type === "task" ? (
                        <Zap
                          size={15}
                          className="shrink-0 text-violet-500"
                        />
                      ) : (
                        <Clock3
                          size={15}
                          className="shrink-0 text-[var(--text-muted)]"
                        />
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <p className="text-xs text-[var(--text-muted)]">
                        {formatDuration(item.duration || 0)}
                      </p>

                      {item.status === "active" && (
                        <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-500">
                          In progress
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Link
            to="/planner"
            className="mt-6 flex items-center justify-center gap-2 rounded-xl border border-[var(--border)] py-3 text-xs font-medium text-[var(--text-secondary)] transition hover:border-violet-500/30 hover:text-violet-500"
          >
            View full schedule <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* MOTIVATIONAL SECTION */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-amber-500/10 p-3">
            <Flame size={21} className="text-amber-500" />
          </div>

          <div>
            <h3 className="font-semibold text-[var(--text-primary)]">
              Consistency beats intensity.
            </h3>

            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Focus on showing up today. Your future self will thank you.
            </p>
          </div>
        </div>

        <Link
          to="/focus"
          className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm font-medium text-[var(--text-primary)] transition hover:border-violet-500/30 hover:text-violet-500"
        >
          Start a session <ArrowRight size={16} />
        </Link>
      </section>
    </div>
  );
}

export default Dashboard;
