
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";
import {
  ArrowLeft,
  Target,
  Loader2,
  AlertCircle,
  Sparkles,
  CalendarDays,
  Flag,
  FileText,
} from "lucide-react";

function CreateGoal() {
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "career",
    priority: "medium",
    deadline: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.title.trim()) {
      setError("Please enter a goal title.");
      return;
    }

    try {
      setLoading(true);

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
        deadline: form.deadline
          ? new Date(`${form.deadline}T23:59:59`).toISOString()
          : null,
      };

      await api.post("/goals", payload);

      navigate("/goals", {
        replace: true,
        state: { message: "Goal created successfully!" },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to create your goal. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-violet-500/60";

  const labelClass =
    "mb-2 block text-sm font-medium text-[var(--text-secondary)]";

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Header */}
      <section>
        <Link
          to="/goals"
          className="mb-6 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] transition hover:text-violet-500"
        >
          <ArrowLeft size={16} />
          Back to goals
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-500/10 p-3">
            <Target size={24} className="text-violet-500" />
          </div>

          <div>
            <div className="mb-1 flex items-center gap-2 text-sm text-violet-500">
              <Sparkles size={14} />
              Make it happen
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Create a Goal
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
          Define what you want to achieve. DoNow AI will help you turn
          your goal into actionable steps.
        </p>
      </section>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-colors sm:p-8"
      >
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
            <AlertCircle
              size={19}
              className="mt-0.5 shrink-0 text-red-500"
            />
            <p className="text-sm text-red-500">{error}</p>
          </div>
        )}

        {/* Goal Title */}
        <div>
          <label htmlFor="title" className={labelClass}>
            Goal title <span className="text-red-500">*</span>
          </label>

          <input
            id="title"
            name="title"
            type="text"
            value={form.title}
            onChange={handleChange}
            placeholder="e.g. Prepare for SDE placements"
            maxLength={120}
            required
            className={inputClass}
          />

          <p className="mt-2 text-right text-xs text-[var(--text-muted)]">
            {form.title.length}/120
          </p>
        </div>

        {/* Description */}
        <div>
          <label
            htmlFor="description"
            className={`${labelClass} flex items-center gap-2`}
          >
            <FileText size={15} />
            Description
          </label>

          <textarea
            id="description"
            name="description"
            value={form.description}
            onChange={handleChange}
            placeholder="Describe what you want to accomplish and why it matters..."
            rows={4}
            maxLength={1000}
            className={`${inputClass} resize-y`}
          />

          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Be specific about the outcome you want to achieve.
          </p>
        </div>

        {/* Category and Priority */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="category" className={labelClass}>
              Category
            </label>

            <select
              id="category"
              name="category"
              value={form.category}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="career">Career</option>
              <option value="personal">Personal</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="priority"
              className={`${labelClass} flex items-center gap-2`}
            >
              <Flag size={15} />
              Priority
            </label>

            <select
              id="priority"
              name="priority"
              value={form.priority}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        {/* Deadline */}
        <div>
          <label
            htmlFor="deadline"
            className={`${labelClass} flex items-center gap-2`}
          >
            <CalendarDays size={15} />
            Deadline
            <span className="text-xs font-normal text-[var(--text-muted)]">
              (Optional)
            </span>
          </label>

          <input
            id="deadline"
            name="deadline"
            type="date"
            value={form.deadline}
            onChange={handleChange}
            min={new Date().toLocaleDateString("en-CA", {
              timeZone: "Asia/Kolkata",
            })}
            className={`${inputClass} [color-scheme:light] dark:[color-scheme:dark]`}
          />

          <p className="mt-2 text-xs text-[var(--text-muted)]">
            Choose when you want to achieve this goal.
          </p>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-6 sm:flex-row sm:justify-end">
          <Link
            to="/goals"
            className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Target size={17} />
                Create Goal
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default CreateGoal;
