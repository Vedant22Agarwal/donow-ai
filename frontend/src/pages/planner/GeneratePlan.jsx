import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  Target,
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

import api from "../../services/api";

const weekdays = [
  { value: 0, label: "Sun" },
  { value: 1, label: "Mon" },
  { value: 2, label: "Tue" },
  { value: 3, label: "Wed" },
  { value: 4, label: "Thu" },
  { value: 5, label: "Fri" },
  { value: 6, label: "Sat" },
];

const inputClass =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)]";

const labelClass = "mb-2 block text-sm font-medium text-[var(--text-primary)]";

function GeneratePlan() {
  const navigate = useNavigate();

  const [goals, setGoals] = useState([]);
  const [loadingGoals, setLoadingGoals] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    goalId: "",
    durationDays: 7,
    dailyAvailableMinutes: 180,
    workingDays: [1, 2, 3, 4, 5, 6],
    additionalContext: "",
    timezone: "Asia/Kolkata",
  });

  useEffect(() => {
    const fetchGoals = async () => {
      try {
        setLoadingGoals(true);
        setError("");

        const response = await api.get("/goals", {
          params: {
            status: "active",
            page: 1,
            limit: 100,
          },
        });

        const activeGoals = response.data.goals || [];

        setGoals(activeGoals);

        if (activeGoals.length > 0) {
          setForm((current) => ({
            ...current,
            goalId: current.goalId || activeGoals[0]._id,
          }));
        }
      } catch (err) {
        setError(
          err.response?.data?.message || "Unable to load your active goals.",
        );
      } finally {
        setLoadingGoals(false);
      }
    };

    fetchGoals();
  }, []);

  const updateField = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const toggleWorkingDay = (day) => {
    setForm((current) => {
      const exists = current.workingDays.includes(day);

      return {
        ...current,
        workingDays: exists
          ? current.workingDays.filter((item) => item !== day)
          : [...current.workingDays, day].sort((a, b) => a - b),
      };
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!form.goalId) {
      setError("Please select a goal.");
      return;
    }

    if (form.workingDays.length === 0) {
      setError("Select at least one working day.");
      return;
    }

    try {
      setSubmitting(true);

      const payload = {
        ...form,
        durationDays: Number(form.durationDays),
        dailyAvailableMinutes: Number(form.dailyAvailableMinutes),
        workingDays: form.workingDays,
      };

      const response = await api.post("/planner/generate", payload);

      if (!response.data.success) {
        throw new Error(response.data.message || "Failed to generate plan.");
      }

      navigate("/planner", {
        replace: true,
        state: {
          successMessage:
            response.data.message || "Your plan was generated successfully.",
        },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Something went wrong while generating your plan.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const selectedGoal = goals.find((goal) => goal._id === form.goalId);

  return (
    <div className="mx-auto min-h-screen max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <div>
        <Link
          to="/planner"
          className="mb-5 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] transition hover:text-[var(--accent)]"
        >
          <ArrowLeft size={17} />
          Back to Planner
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[var(--accent)]/10 p-3">
            <Sparkles size={25} className="text-[var(--accent)]" />
          </div>

          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              Generate a Plan
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Let AI turn your goal into an actionable schedule.
            </p>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-500">
          <AlertCircle size={19} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Goal selection */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <Target size={21} className="text-[var(--accent)]" />
            <div>
              <h2 className="font-semibold text-[var(--text-primary)]">
                Choose your goal
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Select the goal you want to work towards.
              </p>
            </div>
          </div>

          {loadingGoals ? (
            <div className="flex items-center gap-2 py-5 text-sm text-[var(--text-secondary)]">
              <Loader2 size={18} className="animate-spin" />
              Loading your goals...
            </div>
          ) : goals.length === 0 ? (
            <div className="rounded-xl bg-[var(--surface-secondary)] p-5 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                You don't have any active goals yet.
              </p>
              <Link
                to="/goals/new"
                className="mt-3 inline-block text-sm font-semibold text-[var(--accent)]"
              >
                Create a goal →
              </Link>
            </div>
          ) : (
            <>
              <label className={labelClass} htmlFor="goalId">
                Active goal
              </label>

              <select
                id="goalId"
                value={form.goalId}
                onChange={(event) => updateField("goalId", event.target.value)}
                className={inputClass}
                required
              >
                {goals.map((goal) => (
                  <option key={goal._id} value={goal._id}>
                    {goal.title}
                  </option>
                ))}
              </select>

              {selectedGoal && (
                <div className="mt-4 rounded-xl bg-[var(--surface-secondary)] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[var(--accent)]/10 px-3 py-1 text-xs font-medium capitalize text-[var(--accent)]">
                      {selectedGoal.category}
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-3 py-1 text-xs font-medium capitalize text-[var(--text-secondary)]">
                      {selectedGoal.priority} priority
                    </span>
                  </div>

                  {selectedGoal.description && (
                    <p className="mt-3 text-sm text-[var(--text-secondary)]">
                      {selectedGoal.description}
                    </p>
                  )}

                  {selectedGoal.deadline && (
                    <p className="mt-2 text-xs text-[var(--text-muted)]">
                      Deadline:{" "}
                      {new Date(selectedGoal.deadline).toLocaleDateString(
                        "en-IN",
                      )}
                    </p>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* Duration and availability */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <CalendarDays size={21} className="text-[var(--accent)]" />
            <div>
              <h2 className="font-semibold text-[var(--text-primary)]">
                Planning preferences
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Define your timeline and available time.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="durationDays">
                Plan duration
              </label>
              <div className="relative">
                <input
                  id="durationDays"
                  type="number"
                  min="1"
                  max="365"
                  required
                  value={form.durationDays}
                  onChange={(event) =>
                    updateField("durationDays", event.target.value)
                  }
                  className={`${inputClass} pr-16`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)]">
                  days
                </span>
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Between 1 and 365 days.
              </p>
            </div>

            <div>
              <label className={labelClass} htmlFor="dailyAvailableMinutes">
                Daily available time
              </label>
              <div className="relative">
                <input
                  id="dailyAvailableMinutes"
                  type="number"
                  min="15"
                  max="1440"
                  step="15"
                  required
                  value={form.dailyAvailableMinutes}
                  onChange={(event) =>
                    updateField("dailyAvailableMinutes", event.target.value)
                  }
                  className={`${inputClass} pr-20`}
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-[var(--text-muted)]">
                  minutes
                </span>
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Between 15 and 1440 minutes.
              </p>
            </div>
          </div>

          <div className="mt-6">
            <label className={labelClass}>Working days</label>
            <p className="mb-3 text-xs text-[var(--text-secondary)]">
              Select the days when you can work on this goal.
            </p>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {weekdays.map((day) => {
                const selected = form.workingDays.includes(day.value);

                return (
                  <button
                    key={day.value}
                    type="button"
                    onClick={() => toggleWorkingDay(day.value)}
                    aria-pressed={selected}
                    className={`rounded-xl border py-3 text-sm font-semibold transition ${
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
              {form.workingDays.length} of 7 days selected
            </p>
          </div>
        </section>

        {/* Additional context */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="mb-5 flex items-center gap-3">
            <Sparkles size={21} className="text-[var(--accent)]" />
            <div>
              <h2 className="font-semibold text-[var(--text-primary)]">
                Additional context
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Help AI understand your preferences and constraints.
              </p>
            </div>
          </div>

          <label className={labelClass} htmlFor="additionalContext">
            Instructions for AI{" "}
            <span className="font-normal text-[var(--text-muted)]">
              (Optional)
            </span>
          </label>

          <textarea
            id="additionalContext"
            rows={4}
            maxLength={2000}
            value={form.additionalContext}
            onChange={(event) =>
              updateField("additionalContext", event.target.value)
            }
            placeholder="Example: I have college from 9 AM to 4 PM. I prefer studying in the evening. Keep Sundays free for revision..."
            className={`${inputClass} resize-y`}
          />

          <div className="mt-2 text-right text-xs text-[var(--text-muted)]">
            {form.additionalContext.length}/2000
          </div>
        </section>

        {/* Timezone */}
        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <Clock3 size={21} className="text-[var(--accent)]" />
            <div className="flex-1">
              <h2 className="font-semibold text-[var(--text-primary)]">
                Timezone
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Used to generate your schedule correctly.
              </p>
            </div>
          </div>

          <input
            type="text"
            value={form.timezone}
            onChange={(event) => updateField("timezone", event.target.value)}
            required
            maxLength={100}
            className={`${inputClass} mt-4`}
            placeholder="Asia/Kolkata"
          />
        </section>

        {/* Submit */}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link
            to="/planner"
            className="rounded-xl border border-[var(--border)] px-6 py-3 text-center text-sm font-semibold text-[var(--text-secondary)] transition hover:text-[var(--text-primary)]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={submitting || loadingGoals || goals.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Generating plan...
              </>
            ) : (
              <>
                <Sparkles size={18} />
                Generate with AI
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default GeneratePlan;
