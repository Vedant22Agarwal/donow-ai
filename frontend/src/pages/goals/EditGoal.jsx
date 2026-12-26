
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";
import {
  ArrowLeft,
  Target,
  Loader2,
  AlertCircle,
  CalendarDays,
  Flag,
  FileText,
  Save,
} from "lucide-react";

function EditGoal() {
  const { goalId } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    description: "",
    category: "career",
    priority: "medium",
    status: "active",
    deadline: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchGoal = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/goals/${goalId}`);
        const goal = response.data.goal;

        setForm({
          title: goal.title || "",
          description: goal.description || "",
          category: goal.category || "other",
          priority: goal.priority || "medium",
          status: goal.status || "active",
          deadline: goal.deadline
            ? new Date(goal.deadline).toLocaleDateString("en-CA", {
                timeZone: "Asia/Kolkata",
              })
            : "",
        });
      } catch (err) {
        setError(
          err.response?.data?.message ||
            "Unable to load goal details."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchGoal();
  }, [goalId]);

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
      setError("Goal title is required.");
      return;
    }

    try {
      setSaving(true);

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        category: form.category,
        priority: form.priority,
        status: form.status,
        deadline: form.deadline
          ? new Date(`${form.deadline}T23:59:59`).toISOString()
          : null,
      };

      await api.put(`/goals/${goalId}`, payload);

      navigate(`/goals/${goalId}`, {
        replace: true,
        state: { message: "Goal updated successfully!" },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update goal. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] outline-none transition placeholder:text-[var(--text-muted)] focus:border-violet-500/60";

  const labelClass =
    "mb-2 block text-sm font-medium text-[var(--text-secondary)]";

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-[var(--text-secondary)]">
        <Loader2
          size={32}
          className="animate-spin text-violet-500"
        />
        <p className="text-sm">Loading goal details...</p>
      </div>
    );
  }

  if (error && !form.title) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center text-center">
        <AlertCircle size={32} className="text-red-500" />

        <h2 className="mt-4 text-xl font-bold text-[var(--text-primary)]">
          Unable to load goal
        </h2>

        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          {error}
        </p>

        <Link
          to="/goals"
          className="mt-5 rounded-xl border border-[var(--border)] px-5 py-3 text-sm text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
        >
          Back to goals
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Header */}
      <section>
        <Link
          to={`/goals/${goalId}`}
          className="mb-6 inline-flex items-center gap-2 text-sm text-[var(--text-secondary)] transition hover:text-violet-500"
        >
          <ArrowLeft size={16} />
          Back to goal
        </Link>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-500/10 p-3">
            <Target size={24} className="text-violet-500" />
          </div>

          <div>
            <div className="mb-1 text-sm text-violet-500">
              Make adjustments
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-3xl">
              Edit Goal
            </h1>
          </div>
        </div>

        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Update your goal details and keep your progress aligned.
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

        {/* Title */}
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
            maxLength={150}
            required
            className={inputClass}
          />

          <p className="mt-2 text-right text-xs text-[var(--text-muted)]">
            {form.title.length}/150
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
            rows={4}
            maxLength={1000}
            placeholder="Describe what you want to achieve..."
            className={`${inputClass} resize-y`}
          />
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
              <option value="education">Education</option>
              <option value="personal">Personal</option>
              <option value="health">Health</option>
              <option value="finance">Finance</option>
              <option value="other">Other</option>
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

        {/* Status and Deadline */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="status" className={labelClass}>
              Goal status
            </label>

            <select
              id="status"
              name="status"
              value={form.status}
              onChange={handleChange}
              className={inputClass}
            >
              <option value="active">Active</option>
              <option value="paused">Paused</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="deadline"
              className={`${labelClass} flex items-center gap-2`}
            >
              <CalendarDays size={15} />
              Deadline
            </label>

            <input
              id="deadline"
              name="deadline"
              type="date"
              value={form.deadline}
              onChange={handleChange}
              className={`${inputClass} [color-scheme:light] dark:[color-scheme:dark]`}
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-6 sm:flex-row sm:justify-end">
          <Link
            to={`/goals/${goalId}`}
            className="inline-flex items-center justify-center rounded-xl border border-[var(--border)] px-6 py-3 text-sm font-medium text-[var(--text-secondary)] transition hover:bg-[var(--surface-secondary)]"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/20 transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save size={17} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export default EditGoal;
