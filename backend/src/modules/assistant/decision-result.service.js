const createError = (message, statusCode, code) =>
  Object.assign(new Error(message), { statusCode, code });

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const buildDecisionResult = ({ intent, evaluation, userContext }) => {
  // 1. Validate inputs.
  if (!isPlainObject(intent)) {
    throw createError(
      "Valid decision intent is required.",
      400,
      "INVALID_DECISION_INTENT",
    );
  }

  if (!isPlainObject(evaluation) || !isPlainObject(evaluation.answers)) {
    throw createError("Invalid Prism evaluation.", 502, "INVALID_EVALUATION");
  }

  if (!isPlainObject(userContext)) {
    throw createError("User context is required.", 400, "INVALID_USER_CONTEXT");
  }

  if (!isPlainObject(intent.questions)) {
    throw createError(
      "Decision questions are missing.",
      502,
      "MISSING_DECISION_QUESTIONS",
    );
  }

  // 2. Build outcomes.
  const outcomes = Object.entries(evaluation.answers).map(
    ([questionKey, answer]) => {
      if (!isPlainObject(answer)) {
        throw createError(
          `Invalid answer: ${questionKey}`,
          502,
          "INVALID_ANSWER",
        );
      }

      const question = intent.questions[questionKey];

      if (!question) {
        throw createError(
          `Unknown decision question: ${questionKey}`,
          502,
          "UNKNOWN_DECISION_QUESTION",
        );
      }

      // Resolve goal choices only for prioritization decisions.
      if (
        answer.type === "choice" &&
        intent.decisionType === "prioritization"
      ) {
        const criteria = question.criteria;

        if (
          !isPlainObject(criteria) ||
          typeof answer.choice !== "string" ||
          !Object.hasOwn(criteria, answer.choice)
        ) {
          throw createError(
            "Invalid selected choice.",
            502,
            "INVALID_SELECTED_CHOICE",
          );
        }

        const recommendedGoal = (userContext.goals || []).find(
          (goal) =>
            String(goal.id) === answer.choice && goal.status === "active",
        );

        if (!recommendedGoal) {
          throw createError(
            "Selected goal does not exist or is no longer active.",
            502,
            "RECOMMENDED_GOAL_NOT_FOUND",
          );
        }

        return {
          question: questionKey,
          type: "choice",

          recommendedGoal: {
            id: String(recommendedGoal.id),
            title: recommendedGoal.title,
            description: recommendedGoal.description,
            category: recommendedGoal.category,
            priority: recommendedGoal.priority,
            deadline: recommendedGoal.deadline,
          },

          confidence: answer.confidence ?? null,
          probabilities: answer.probabilities ?? null,
        };
      }

      // 4. Preserve other supported answer types.
      return {
        question: questionKey,
        type: answer.type || "unknown",
        value: answer,
      };
    },
  );

  // 5. Return standardized result.
  return {
    status: "evaluated",

    decision: {
      type: intent.decisionType || null,
      reason: intent.reason || null,
      outcomes,
    },

    metadata: {
      model: evaluation.model || null,
      usage: evaluation.usage || null,
      requestId: evaluation.requestId || null,
    },
  };
};
