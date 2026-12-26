import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Clock3,
  Plus,
  RefreshCw,
  Target,
  Loader2,
  AlertCircle,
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

const filters = [
  "all",
  "draft",
  "approved",
  "active",
  "completed",
  "paused",
  "cancelled",
];

function formatDate(date) {
  if (!date) return "Not scheduled";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMinutes(minutes = 0) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours && remainingMinutes) {
    return `${hours}h ${remainingMinutes}m`;
  }

  if (hours) return `${hours}h`;
  return `${remainingMinutes}m`;
}

function Planner() {
  const [plans, setPlans] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchPlans = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = { page, limit: 10 };

      if (status !== "all") {
        params.status = status;
      }

      const response = await api.get("/planner", { params });

      setPlans(response.data.plans || []);
      setPagination(response.data.pagination || null);
    } catch (err) {
      setPlans([]);
      setPagination(null);
      setError(err.response?.data?.message || "Failed to load your plans.");
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const handleFilterChange = (nextStatus) => {
    setStatus(nextStatus);
    setPage(1);
  };

  return (
    <div className="min-h-screen space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Planner
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Turn your goals into structured, actionable plans.
          </p>
        </div>

        <Link
          to="/planner/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)]"
        >
          <Plus size={18} />
          Generate Plan
        </Link>
      </div>

      {/* Filters */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {filters.map((filter) => (
          <button
            key={filter}
            onClick={() => handleFilterChange(filter)}
            className={`shrink-0 rounded-xl px-4 py-2 text-sm font-medium capitalize transition ${
              status === filter
                ? "bg-[var(--accent)] text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {filter}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-red-500">
            <AlertCircle size={18} />
            {error}
          </div>

          <button
            onClick={fetchPlans}
            className="flex items-center gap-2 text-sm font-medium text-red-500"
          >
            <RefreshCw size={15} />
            Retry
          </button>
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="flex min-h-64 items-center justify-center">
          <Loader2 size={30} className="animate-spin text-[var(--accent)]" />
        </div>
      ) : plans.length === 0 ? (
        /* Empty state */
        <div className="flex min-h-72 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 text-center">
          <div className="mb-4 rounded-2xl bg-[var(--surface-secondary)] p-4">
            <CalendarDays size={30} className="text-[var(--text-secondary)]" />
          </div>

          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            No plans found
          </h2>

          <p className="mt-2 max-w-sm text-sm text-[var(--text-secondary)]">
            {status === "all"
              ? "You haven't generated a plan yet. Start by turning one of your goals into an actionable schedule."
              : `You don't have any ${status} plans right now.`}
          </p>

          {status === "all" && (
            <Link
              to="/planner/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white"
            >
              <Plus size={17} />
              Generate your first plan
            </Link>
          )}
        </div>
      ) : (
        /* Plans */
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {plans.map((plan) => (
            <Link
              key={plan._id}
              to={`/planner/${plan._id}`}
              className="group rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition hover:border-[var(--accent)]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="rounded-xl bg-[var(--surface-secondary)] p-3">
                    <Target size={21} className="text-[var(--accent)]" />
                  </div>

                  <div className="min-w-0">
                    <h2 className="truncate font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)]">
                      {plan.title || plan.goal?.title || "Untitled Plan"}
                    </h2>

                    <p className="mt-1 truncate text-sm text-[var(--text-secondary)]">
                      {plan.goal?.title || "Goal unavailable"}
                    </p>
                  </div>
                </div>

                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    statusStyles[plan.status] ||
                    "bg-[var(--surface-secondary)] text-[var(--text-secondary)]"
                  }`}
                >
                  {plan.status}
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <CalendarDays size={14} />
                    Duration
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {plan.durationDays || 0} days
                  </p>
                </div>

                <div>
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Clock3 size={14} />
                    Daily availability
                  </div>
                  <p className="mt-1 text-sm font-semibold text-[var(--text-primary)]">
                    {formatMinutes(plan.dailyAvailableMinutes)}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[var(--border)] pt-4">
                <span className="text-xs text-[var(--text-muted)]">
                  Created {formatDate(plan.createdAt)}
                </span>

                <span className="text-sm font-medium text-[var(--accent)]">
                  View plan →
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && pagination && pagination.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[var(--border)] pt-5">
          <p className="text-sm text-[var(--text-secondary)]">
            Page {pagination.currentPage} of {pagination.totalPages}
          </p>

          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
              className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            <button
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
              className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Planner;
