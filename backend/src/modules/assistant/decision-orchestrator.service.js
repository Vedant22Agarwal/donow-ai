import { detectDecisionIntent } from "./decision-intent.service.js";
import { buildDecisionContext } from "./decision-context.service.js";
import { buildDecisionResult } from "./decision-result.service.js";

import { evaluateWithPrism } from "./prism.service.js";

import { buildTaskEvaluationContext } from "./task-evaluation.service.js";
import { evaluateTasksWithPrism } from "./task-prism.service.js";

const createError = (message, statusCode, code) =>
  Object.assign(new Error(message), { statusCode, code });

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

// Extract the goal ID from a task's populated or unpopulated goal field.
const getTaskGoalId = (task) => {
  if (!task?.goal) return null;

  if (typeof task.goal === "object") {
    return String(task.goal.id || task.goal._id || "");
  }

  return String(task.goal);
};

// Resolve a task-only decision to one active goal.
// An explicit additionalContext.goalId takes precedence.
// Otherwise, infer the goal from the actual task IDs in the Prism questions.
const resolveTaskOnlyGoal = ({
  intentResult,
  userContext,
  additionalContext,
}) => {
  const activeGoals = (userContext.goals || []).filter(
    (goal) => goal.status === "active" && goal.id,
  );

  const explicitGoalId = additionalContext.goalId;

  if (explicitGoalId) {
    const goal = activeGoals.find(
      (item) => String(item.id) === String(explicitGoalId),
    );

    if (!goal) {
      throw createError(
        "The specified goal is not an active goal.",
        400,
        "INVALID_TASK_GOAL",
      );
    }

    return goal;
  }

  const tasks = userContext.tasks?.all || [];

  const referencedTaskIds = new Set();

  for (const question of Object.values(intentResult.questions || {})) {
    if (question?.type !== "choice" || !isPlainObject(question.criteria)) {
      continue;
    }

    for (const taskId of Object.keys(question.criteria)) {
      referencedTaskIds.add(String(taskId));
    }
  }

  if (referencedTaskIds.size === 0) {
    throw createError(
      "Task-only decisions require actual task alternatives or an explicit goalId.",
      400,
      "TASK_GOAL_NOT_IDENTIFIED",
    );
  }

  const referencedTasks = tasks.filter((task) =>
    referencedTaskIds.has(String(task.id)),
  );

  // Every referenced task must exist in the current user context.
  if (referencedTasks.length !== referencedTaskIds.size) {
    throw createError(
      "One or more referenced tasks could not be found.",
      400,
      "INVALID_TASK_REFERENCES",
    );
  }

  const goalIds = [
    ...new Set(referencedTasks.map(getTaskGoalId).filter(Boolean)),
  ];

  // All task alternatives must belong to exactly one goal.
  if (goalIds.length !== 1) {
    throw createError(
      "Task alternatives must belong to one identifiable goal.",
      400,
      "AMBIGUOUS_TASK_GOAL",
    );
  }

  const goal = activeGoals.find((item) => String(item.id) === goalIds[0]);

  if (!goal) {
    throw createError(
      "The goal associated with these tasks is not active.",
      400,
      "INVALID_TASK_GOAL",
    );
  }

  return goal;
};

// Run the task evaluation pipeline for a selected goal.
const runTaskEvaluation = async ({
  recommendedGoal,
  userContext,
  additionalContext,
}) => {
  const taskContext = buildTaskEvaluationContext({
    recommendedGoal,
    userContext,
    additionalContext,
  });

  return evaluateTasksWithPrism(taskContext);
};


export const orchestrateDecision = async ({
  userId,
  messages,
  language = "auto",
  additionalContext = {},
}) => {
  // 1. Validate input.
  if (!userId) {
    throw createError("User ID is required.", 401, "UNAUTHORIZED");
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    throw createError(
      "Conversation messages are required.",
      400,
      "INVALID_MESSAGES",
    );
  }

  if (!isPlainObject(additionalContext)) {
    throw createError(
      "Additional context must be an object.",
      400,
      "INVALID_CONTEXT",
    );
  }

  // 2. Detect initial intent.
  const initialIntent = await detectDecisionIntent({
    messages,
    language,
  });

  // console.log(
  //   "\n========== INITIAL INTENT DEBUG ==========",
  // );

  // console.log(
  //   JSON.stringify(initialIntent, null, 2),
  // );

  // console.log(
  //   "==========================================\n",
  // );

  if (!initialIntent?.intent) {
    throw createError(
      "Intent detection returned an invalid result.",
      502,
      "INVALID_INTENT_RESULT",
    );
  }

  // 3. Ordinary conversation does not require database context or Prism.
  if (initialIntent.intent === "conversation") {
    return {
      status: "conversation",
      intent: initialIntent,
      context: null,
      evaluation: null,
      taskEvaluation: null,
    };
  }

  // 4. Load the latest user context.
  const userContext = await buildDecisionContext(userId);

  // 5. Detect intent again using actual database context.
  const intentResult = await detectDecisionIntent({
    messages,
    language,
    userContext,
    additionalContext,
  });

  // console.log(
  //   "\n========== CONTEXT-AWARE INTENT DEBUG ==========",
  // );

  // console.log(
  //   JSON.stringify(intentResult, null, 2),
  // );

  // console.log(
  //   "================================================\n",
  // );

  if (
    !intentResult ||
    !["decision", "insufficient_context"].includes(intentResult.intent)
  ) {
    throw createError(
      "Context-aware intent detection returned an invalid result.",
      502,
      "INVALID_INTENT_RESULT",
    );
  }

  // 6. Return if essential information is missing.
  if (
    intentResult.intent === "insufficient_context" ||
    (intentResult.missingInformation?.length ?? 0) > 0
  ) {
    return {
      status: "needs_clarification",
      intent: intentResult,
      context: userContext,
      evaluation: null,
      taskEvaluation: null,
    };
  }

  // 7. Validate decision scope.
  const validScopes = new Set([
    "goal_only",
    "goal_and_task",
    "task_only",
  ]);

  if (!validScopes.has(intentResult.decisionScope)) {
    throw createError(
      "Intent detection returned an unsupported decision scope.",
      502,
      "INVALID_DECISION_SCOPE",
    );
  }

  // 8. Validate Prism questions.
  if (
    !isPlainObject(intentResult.questions) ||
    Object.keys(intentResult.questions).length === 0
  ) {
    throw createError(
      "Intent detection returned no evaluation questions.",
      502,
      "INVALID_INTENT_RESULT",
    );
  }

  // 9. TASK-ONLY PATH
  // The goal is already identified; do not run goal-level Prism.
  if (intentResult.decisionScope === "task_only") {
    const recommendedGoal = resolveTaskOnlyGoal({
      intentResult,
      userContext,
      additionalContext,
    });

    const taskEvaluation = await runTaskEvaluation({
      recommendedGoal,
      userContext,
      additionalContext,
    });

    const result = {
      status: taskEvaluation.status,
      intent: intentResult,
      decision: {
        type: intentResult.decisionType,
        scope: intentResult.decisionScope,
        reason: intentResult.reason,
        recommendedGoal: {
          id: String(recommendedGoal.id),
          title: recommendedGoal.title,
        },
        recommendedTask: taskEvaluation.recommendedTask,
      },
      evaluation: null,
      taskEvaluation,
      context: userContext,
    };

    // console.log(
    //   "\n========== TASK-ONLY DECISION DEBUG ==========",
    // );

    // console.log(
    //   JSON.stringify(result, null, 2),
    // );

    // console.log(
    //   "==============================================\n",
    // );

    return result;
  }

  // 10. Construct goal-level decision state.
  const state = {
    decisionType: intentResult.decisionType,
    decisionScope: intentResult.decisionScope,
    reason: intentResult.reason,
    conversation: messages.slice(-10),
    userContext,
    additionalContext,
  };

  // 11. Evaluate goals using Sarvam Prism.
  const evaluation = await evaluateWithPrism({
    state,
    questions: intentResult.questions,
  });

  // 12. Convert goal-level Prism output into a decision result.
  const result = buildDecisionResult({
    intent: intentResult,
    evaluation,
    userContext,
  });

  // console.log(
  //   "\n========== GOAL DECISION DEBUG ==========",
  // );

  // console.log("Decision type:", intentResult.decisionType);
  // console.log("Decision scope:", intentResult.decisionScope);

  // console.log(
  //   "Intent questions:",
  //   JSON.stringify(intentResult.questions, null, 2),
  // );

  // console.log(
  //   "Prism evaluation:",
  //   JSON.stringify(evaluation, null, 2),
  // );

  // console.log(
  //   "Built decision result:",
  //   JSON.stringify(result, null, 2),
  // );

  // console.log(
  //   "=========================================\n",
  // );

  // 13. GOAL-ONLY PATH
  // Return immediately without evaluating tasks.
  if (intentResult.decisionScope === "goal_only") {
    return {
      ...result,
      intent: intentResult,
      taskEvaluation: null,
      context: userContext,
    };
  }

  // 14. GOAL-AND-TASK PATH
  // First select a goal, then select a task belonging to that goal.
  if (intentResult.decisionScope === "goal_and_task") {
    const recommendedGoal = result.decision.outcomes.find(
      (outcome) => outcome.recommendedGoal,
    )?.recommendedGoal;

    if (!recommendedGoal) {
      throw createError(
        "Goal evaluation did not produce a recommended goal.",
        502,
        "GOAL_RECOMMENDATION_MISSING",
      );
    }

    const taskEvaluation = await runTaskEvaluation({
      recommendedGoal,
      userContext,
      additionalContext,
    });

    const finalResult = {
      ...result,
      intent: intentResult,
      taskEvaluation,
      context: userContext,
    };

    // console.log(
    //   "\n========== GOAL + TASK RESULT DEBUG ==========",
    // );

    // console.log(
    //   JSON.stringify(finalResult, null, 2),
    // );

    // console.log(
    //   "==============================================\n",
    // );

    return finalResult;
  }

  throw createError(
    "Unable to process the requested decision scope.",
    500,
    "UNHANDLED_DECISION_SCOPE",
  );
};

