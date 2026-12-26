
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import {
  Target,
  Plus,
  Search,
  CalendarDays,
  ArrowRight,
  Loader2,
  AlertCircle,
  RefreshCw,
  MoreHorizontal,
  CheckCircle2,
  Clock3,
} from "lucide-react";

const categoryStyles = {
  career: "bg-blue-400/10 text-blue-500",
  personal: "bg-violet-400/10 text-violet-500",
  health: "bg-emerald-400/10 text-emerald-500",
  learning: "bg-amber-400/10 text-amber-500",
  finance: "bg-cyan-400/10 text-cyan-500",
};

const priorityStyles = {
  urgent: "bg-red-400/10 text-red-500",
  high: "bg-orange-400/10 text-orange-500",
  medium: "bg-amber-400/10 text-amber-500",
  low: "bg-slate-400/10 text-slate-500",
};

function formatDate(date) {
  if (!date) return "No deadline";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

function Goals() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");

  const fetchGoals = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/goals");
      setGoals(response.data.goals || []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load your goals."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchGoals();
  }, []);

  const filteredGoals = goals.filter((goal) => {
    const matchesSearch =
      goal.title.toLowerCase().includes(search.toLowerCase()) ||
      goal.description?.toLowerCase().includes(search.toLowerCase());

    const matchesFilter =
      filter === "all" || goal.status === filter;

    return matchesSearch && matchesFilter;
  });

  const activeCount = goals.filter(
    (goal) => goal.status === "active"
  ).length;

  const completedCount = goals.filter(
    (goal) => goal.status === "completed"
  ).length;

  const getGoalIcon = () => Target;

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-[var(--text-muted)]">
        <Loader2 size={32} className="animate-spin text-violet-500" />
        <p className="text-sm">Loading your goals...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-violet-500">
            <Target size={16} />
            Your ambitions, organized
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl lg:text-4xl">
            My Goals
          </h1>

          <p className="mt-2 text-sm text-[var(--text-secondary)] sm:text-base">
            Turn your bigger ambitions into achievable actions.
          </p>
        </div>

        <Link
          to="/goals/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition hover:bg-violet-500"
        >
          <Plus size={18} />
          Create Goal
        </Link>
      </section>

      {/* Error */}
      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <AlertCircle size={19} className="mt-0.5 shrink-0 text-red-500" />
            <p className="text-sm text-red-500">{error}</p>
          </div>

          <button
            onClick={fetchGoals}
            className="flex items-center gap-2 text-sm text-red-500 transition hover:text-red-400"
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          {
            label: "Total goals",
            value: goals.length,
            icon: Target,
            color: "text-violet-500",
            bg: "bg-violet-500/10",
          },
          {
            label: "Active goals",
            value: activeCount,
            icon: Clock3,
            color: "text-blue-500",
            bg: "bg-blue-500/10",
          },
          {
            label: "Completed goals",
            value: completedCount,
            icon: CheckCircle2,
            color: "text-emerald-500",
            bg: "bg-emerald-500/10",
          },
        ].map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors"
            >
              <div className={`mb-4 inline-flex rounded-xl p-2.5 ${stat.bg}`}>
                <Icon size={20} className={stat.color} />
              </div>

              <p className="text-sm text-[var(--text-secondary)]">
                {stat.label}
              </p>
              <p className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
                {stat.value}
              </p>
            </div>
          );
        })}
      </section>

      {/* Search and Filters */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your goals..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 pl-10 pr-4 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-violet-500/50"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {["all", "active", "completed", "paused"].map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-lg px-4 py-2 text-xs font-medium capitalize transition ${
                filter === item
                  ? "bg-violet-600 text-white"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-violet-500/40 hover:text-[var(--text-primary)]"
              }`}
            >
              {item === "all" ? "All goals" : item}
            </button>
          ))}
        </div>
      </section>

      {/* Goals Grid */}
      {filteredGoals.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-16 text-center">
          <Target size={34} className="mx-auto text-[var(--text-muted)]" />

          <h3 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
            {search || filter !== "all"
              ? "No matching goals found"
              : "No goals created yet"}
          </h3>

          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {search || filter !== "all"
              ? "Try changing your search or filter."
              : "Start with one goal. DoNow AI will help you break it down."}
          </p>

          {!search && filter === "all" && (
            <Link
              to="/goals/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500"
            >
              <Plus size={16} />
              Create your first goal
            </Link>
          )}
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {filteredGoals.map((goal) => {
            const GoalIcon = getGoalIcon(goal.category);

            return (
              <div
                key={goal._id}
                className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition hover:border-violet-500/40 sm:p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="rounded-xl bg-violet-500/10 p-3">
                      <GoalIcon size={21} className="text-violet-500" />
                    </div>

                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-[var(--text-primary)]">
                        {goal.title}
                      </h3>

                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        Created {formatDate(goal.createdAt)}
                      </p>
                    </div>
                  </div>

                  <MoreHorizontal
                    size={20}
                    className="shrink-0 text-[var(--text-muted)]"
                  />
                </div>

                <p className="mt-5 min-h-10 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {goal.description || "No description provided."}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize ${
                      categoryStyles[goal.category?.toLowerCase()] ||
                      "bg-slate-400/10 text-slate-500"
                    }`}
                  >
                    {goal.category || "General"}
                  </span>

                  <span
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium capitalize ${
                      priorityStyles[goal.priority?.toLowerCase()] ||
                      "bg-slate-400/10 text-slate-500"
                    }`}
                  >
                    {goal.priority || "Normal"} priority
                  </span>

                  <span className="rounded-lg bg-[var(--surface-secondary)] px-2.5 py-1 text-[11px] font-medium capitalize text-[var(--text-secondary)]">
                    {goal.status}
                  </span>
                </div>

                <div className="mt-5 flex flex-col gap-3 border-t border-[var(--border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <CalendarDays size={14} />
                    {formatDate(goal.deadline)}
                  </div>

                  <Link
                    to={`/goals/${goal._id}`}
                    className="flex items-center gap-2 text-xs font-medium text-violet-500 transition hover:text-violet-400"
                  >
                    View details <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

export default Goals;
