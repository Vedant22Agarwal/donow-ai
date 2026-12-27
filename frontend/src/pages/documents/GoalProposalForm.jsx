import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  FileText,
} from "lucide-react";

import api from "../../services/api";

function GoalProposalForm({ documentId }) {
  const navigate = useNavigate();

  const [proposal, setProposal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generateProposal = async () => {
    try {
      setLoading(true);
      setError("");
      setProposal(null);

      const response = await api.post(
        `/documents/${documentId}/goal-proposal`
      );

      if (!response.data.success) {
        throw new Error(
          response.data.message || "Unable to generate a goal proposal."
        );
      }

      setProposal(response.data.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to generate a goal proposal."
      );
    } finally {
      setLoading(false);
    }
  };

  const reviewGoal = () => {
    if (!proposal?.goal) {
      setError("No goal proposal is available to review.");
      return;
    }

    navigate("/goals/new", {
      state: {
        documentId,
        goalProposal: {
          title: proposal.goal.title || "",
          description: proposal.goal.description || "",
          category: proposal.goal.category || "other",
          priority: proposal.goal.priority || "medium",
          deadline: proposal.goal.deadline
            ? String(proposal.goal.deadline).slice(0, 10)
            : "",
        },
      },
    });
  };

  return (
    <section className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-500">
          <Sparkles size={22} />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">
            Create a goal with AI
          </h2>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Let AI understand your document and suggest a goal based on its
            contents.
          </p>
        </div>
      </div>

      {!proposal && (
        <button
          type="button"
          onClick={generateProposal}
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
        >
          {loading ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Generating proposal...
            </>
          ) : (
            <>
              <Sparkles size={17} />
              Generate goal proposal
            </>
          )}
        </button>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-500">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {proposal && (
        <div className="space-y-5">
          {proposal.isActionable === false || !proposal.goal ? (
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
              <div className="flex items-start gap-2 text-amber-600">
                <AlertCircle size={19} className="mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">
                    A goal proposal could not be generated
                  </p>
                  <p className="mt-1 text-sm">
                    {proposal.reason ||
                      "There was not enough meaningful information in this document to suggest a goal."}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={generateProposal}
                disabled={loading}
                className="mt-4 text-sm font-semibold text-violet-600 hover:text-violet-700 disabled:opacity-50"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-600">
                <CheckCircle2 size={18} />
                AI goal proposal generated
              </div>

              <div className="space-y-4 rounded-xl border border-[var(--border)] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-violet-500">
                  <FileText size={15} />
                  Suggested goal
                </div>

                <div>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    Title
                  </p>
                  <p className="mt-1 font-semibold text-[var(--text-primary)]">
                    {proposal.goal.title}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-[var(--text-secondary)]">
                    Description
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-[var(--text-secondary)]">
                    {proposal.goal.description || "No description provided."}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      Category
                    </p>
                    <p className="mt-1 text-sm capitalize text-[var(--text-primary)]">
                      {proposal.goal.category || "other"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      Priority
                    </p>
                    <p className="mt-1 text-sm capitalize text-[var(--text-primary)]">
                      {proposal.goal.priority || "medium"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-[var(--text-secondary)]">
                      Deadline
                    </p>
                    <p className="mt-1 text-sm text-[var(--text-primary)]">
                      {proposal.goal.deadline
                        ? String(proposal.goal.deadline).slice(0, 10)
                        : "Not specified"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-violet-500/5 p-4">
                <p className="text-sm text-[var(--text-secondary)]">
                  Review the suggested goal in the existing goal form. You can
                  change any detail before creating it.
                </p>

                <button
                  type="button"
                  onClick={reviewGoal}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-700 sm:w-auto"
                >
                  Review and edit goal
                  <ArrowRight size={17} />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

export default GoalProposalForm;