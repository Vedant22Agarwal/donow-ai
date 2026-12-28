import { generateChatCompletion } from "../../config/sarvam.client.js";

const INTENT_SYSTEM_PROMPT = `
You are the decision-intent classifier for DoNow AI.

Classify the latest user message using conversation history,
user context, and additional context.

SUPPORTED INTENTS:
- conversation
- decision
- insufficient_context

SUPPORTED DECISION TYPES:
- prioritization
- scheduling
- trade_off
- replanning
- none

SUPPORTED DECISION SCOPES:
- goal_only
- goal_and_task
- task_only
- none

DECISION SCOPE RULES:
- Use goal_only when the user asks which goal to prioritize.
- Use goal_and_task when a goal must first be selected, followed
  by a task recommendation within that goal.
- Use task_only when the relevant goal is already identified,
  explicitly selected, or reliably inferred from context.
- Use none for conversation or insufficient_context.

STRICT ID RULES:
- goal_only and goal_and_task: ONLY active goal IDs are valid choice keys.
- task_only: ONLY pending task IDs belonging to the selected goal
  are valid choice keys.
- Never mix goal IDs and task IDs in the same choice question.
- For goal_and_task, select a goal first, then evaluate its tasks.
- For task_only, do not run goal-level Prism evaluation.
- Do not change decision scope merely because the decision type is scheduling.

INITIAL DETECTION RULES:
- Intent detection may run without database context.
- During initial detection, userContext may be null.
- Never invent goals, tasks, or identifiers.
- Do not conclude that goal prioritization is impossible merely
  because database context is unavailable.
- Never require two active goals for a task-level decision.
- If the user asks what task to work on, classify it as a decision
  and defer alternative selection until context is available.
- When context is available, prefer task_only if the relevant
  goal can be identified and has pending tasks.
- Use goal_and_task only when goals genuinely need to be compared
  before selecting a task.

Return JSON with exactly these fields:

{
  "intent": "conversation | decision | insufficient_context",
  "reason": "Short explanation",
  "decision_type": "prioritization | scheduling | trade_off | replanning | none",
  "decision_scope": "goal_only | goal_and_task | task_only | none",
  "questions": {},
  "missing_information": []
}

PRISM QUESTION FORMAT:

Yes/no:
{
  "type": "noul",
  "instructions": "Question",
  "criteria": {
    "true": "When yes applies",
    "false": "When no applies"
  }
}

Choose one:
{
  "type": "choice",
  "instructions": "Question",
  "criteria": {
    "option_a": "Description A",
    "option_b": "Description B"
  }
}

Ordered score:
{
  "type": "score",
  "instructions": "Question",
  "criteria": ["Low", "Medium", "High"]
}

RULES:
- Use actual user context.
- Never invent goals, tasks, IDs or deadlines.
- Never ask for information already available.
- For goal prioritization, use actual active goal IDs.
- For task selection, use actual pending task IDs.
- Every decision must contain at least one valid Prism question.
- If active goals are available, do not ask the user to repeat them.
- Missing task details are not missing information for goal prioritization.
- If essential information is missing, return insufficient_context.
- Greetings and general conversation must return conversation.
- Every question must contain only type, instructions and criteria.
- Return JSON only.
`;

const VALID_INTENTS = new Set([
  "conversation",
  "decision",
  "insufficient_context",
]);

const VALID_DECISION_TYPES = new Set([
  "prioritization",
  "scheduling",
  "trade_off",
  "replanning",
  "none",
]);

const VALID_DECISION_SCOPES = new Set([
  "goal_only",
  "goal_and_task",
  "task_only",
  "none",
]);

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isValidPrismQuestion = (question) => {
  if (!isPlainObject(question)) return false;

  if (
    Object.keys(question).some(
      (key) => !["type", "instructions", "criteria"].includes(key),
    )
  ) {
    return false;
  }

  if (
    typeof question.instructions !== "string" ||
    !question.instructions.trim()
  ) {
    return false;
  }

  if (question.type === "noul") {
    return (
      isPlainObject(question.criteria) &&
      typeof question.criteria.true === "string" &&
      typeof question.criteria.false === "string"
    );
  }

  if (question.type === "choice") {
    return (
      isPlainObject(question.criteria) &&
      Object.keys(question.criteria).length >= 2 &&
      Object.keys(question.criteria).length <= 255 &&
      Object.values(question.criteria).every(
        (value) => typeof value === "string" && value.trim(),
      )
    );
  }

  if (question.type === "score") {
    return (
      Array.isArray(question.criteria) &&
      question.criteria.length >= 2 &&
      question.criteria.length <= 10 &&
      question.criteria.every(
        (value) => typeof value === "string" && value.trim(),
      )
    );
  }

  return false;
};

const hasValidQuestions = (questions) =>
  isPlainObject(questions) &&
  Object.keys(questions).length > 0 &&
  Object.values(questions).every(isValidPrismQuestion);

const getTaskGoalId = (task) => {
  if (task?.goal && typeof task.goal === "object") {
    return String(task.goal.id || task.goal._id || "");
  }

  return String(task?.goal || "");
};

const getPendingTasks = (userContext) =>
  (userContext?.tasks?.all || []).filter(
    (task) => task?.id && ["todo", "in_progress"].includes(task.status),
  );

const getActiveGoals = (userContext) =>
  (userContext?.goals || []).filter(
    (goal) =>
      goal?.id && typeof goal.title === "string" && goal.status === "active",
  );

// Deterministic fallback for task and goal prioritization.
const buildPrioritizationFallback = ({
  userContext,
  additionalContext,
  messages = [],
}) => {
  if (!userContext) return null;

  const latestUserMessage = [...messages]
    .reverse()
    .find((message) => message.role === "user");

  const messageText =
    typeof latestUserMessage?.content === "string"
      ? latestUserMessage.content.toLowerCase()
      : "";

  const asksForTask =
    /\b(task|action|what should i do next|what to work on next|complete next|start next|work on next)\b/i.test(
      messageText,
    );

  const activeGoals = getActiveGoals(userContext);
  const pendingTasks = getPendingTasks(userContext);

  const availableMinutes = additionalContext?.availableMinutes;

  const timeDescription =
    Number.isFinite(availableMinutes) && availableMinutes > 0
      ? ` within ${availableMinutes} available minutes`
      : "";

  // Task-level fallback.
  if (asksForTask) {
    const explicitGoalId = additionalContext?.goalId
      ? String(additionalContext.goalId)
      : null;

    const taskGoalIds = [
      ...new Set(pendingTasks.map(getTaskGoalId).filter(Boolean)),
    ];

    const inferredGoalId =
      explicitGoalId || (taskGoalIds.length === 1 ? taskGoalIds[0] : null);

    const selectedGoal = activeGoals.find(
      (goal) => String(goal.id) === inferredGoalId,
    );

    if (selectedGoal) {
      const goalTasks = pendingTasks.filter(
        (task) => getTaskGoalId(task) === inferredGoalId,
      );

      if (goalTasks.length >= 2) {
        return {
          intent: "decision",
          reason:
            "The user wants to choose the next task within an identifiable active goal.",
          decisionType: "prioritization",
          decisionScope: "task_only",
          questions: {
            choice: {
              type: "choice",
              instructions: `Which pending task should be completed first within ${selectedGoal.title}${timeDescription}?`,
              criteria: Object.fromEntries(
                goalTasks.map((task) => [
                  String(task.id),
                  `${task.title} (${task.priority || "normal"} priority, ${task.estimatedDuration ?? "unknown"} minutes)`,
                ]),
              ),
            },
          },
          missingInformation: [],
        };
      }

      // Do not manufacture a one-option Prism question.
      // The orchestrator's task evaluation handles single tasks.
      if (goalTasks.length === 1) {
        return {
          intent: "decision",
          reason:
            "Only one pending task is available under the identified goal.",
          decisionType: "prioritization",
          decisionScope: "task_only",
          questions: {
            choice: {
              type: "choice",
              instructions: "Which pending task should be completed first?",
              criteria: {
                [String(goalTasks[0].id)]: goalTasks[0].title,
                // This branch is handled before Prism evaluation.
                // It is not a valid multi-option Prism question.
              },
            },
          },
          missingInformation: [],
        };
      }
    }
  }

  // Goal-level fallback.
  if (activeGoals.length >= 2) {
    return {
      intent: "decision",
      reason: "Active goals are available for prioritization.",
      decisionType: "prioritization",
      decisionScope: asksForTask ? "goal_and_task" : "goal_only",
      questions: {
        choice: {
          type: "choice",
          instructions: `Which active goal should be prioritized first${timeDescription}?`,
          criteria: Object.fromEntries(
            activeGoals.map((goal) => [String(goal.id), goal.title]),
          ),
        },
      },
      missingInformation: [],
    };
  }

  return null;
};

// Normalize goal-level questions using actual active goal IDs.
const normalizePrioritizationIntent = ({
  result,
  userContext,
  additionalContext,
}) => {
  if (
    result.intent !== "decision" ||
    result.decisionType !== "prioritization" ||
    !["goal_only", "goal_and_task"].includes(result.decisionScope)
  ) {
    return result;
  }

  const goals = getActiveGoals(userContext);

  if (goals.length < 2) return result;

  const availableMinutes = additionalContext?.availableMinutes;

  const timeDescription =
    Number.isFinite(availableMinutes) && availableMinutes > 0
      ? ` within ${availableMinutes} available minutes`
      : "";

  return {
    ...result,
    questions: {
      choice: {
        type: "choice",
        instructions: `Which active goal should be prioritized first${timeDescription}?`,
        criteria: Object.fromEntries(
          goals.map((goal) => [String(goal.id), goal.title]),
        ),
      },
    },
    missingInformation: [],
  };
};

// Normalize task-level questions using actual pending task IDs.
const normalizeTaskOnlyIntent = ({
  result,
  userContext,
  additionalContext,
}) => {
  if (
    result.intent !== "decision" ||
    !["task_only", "goal_and_task"].includes(result.decisionScope)
  ) {
    return result;
  }

  const activeGoals = getActiveGoals(userContext);
  const pendingTasks = getPendingTasks(userContext);

  const criteria = result.questions?.choice?.criteria || {};
  const referencedIds = Object.keys(criteria);

  let goalId = additionalContext?.goalId
    ? String(additionalContext.goalId)
    : null;

  if (!goalId && referencedIds.length >= 2) {
    const matchedTasks = pendingTasks.filter((task) =>
      referencedIds.includes(String(task.id)),
    );

    const matchedGoalIds = [
      ...new Set(matchedTasks.map(getTaskGoalId).filter(Boolean)),
    ];

    if (
      matchedTasks.length === referencedIds.length &&
      matchedGoalIds.length === 1
    ) {
      goalId = matchedGoalIds[0];
    }
  }

  if (!goalId) {
    const pendingGoalIds = [
      ...new Set(pendingTasks.map(getTaskGoalId).filter(Boolean)),
    ];

    if (pendingGoalIds.length === 1) {
      goalId = pendingGoalIds[0];
    }
  }

  if (!goalId) return result;

  const selectedGoal = activeGoals.find((goal) => String(goal.id) === goalId);

  if (!selectedGoal) return result;

  const goalTasks = pendingTasks.filter(
    (task) => getTaskGoalId(task) === goalId,
  );

  if (goalTasks.length < 2) return result;

  const availableMinutes = additionalContext?.availableMinutes;

  const timeDescription =
    Number.isFinite(availableMinutes) && availableMinutes > 0
      ? ` within ${availableMinutes} available minutes`
      : "";

  return {
    ...result,
    decisionScope: "task_only",
    questions: {
      choice: {
        type: "choice",
        instructions: `Which pending task should be completed first within ${selectedGoal.title}${timeDescription}?`,
        criteria: Object.fromEntries(
          goalTasks.map((task) => [
            String(task.id),
            `${task.title} (${task.priority || "normal"} priority, ${task.estimatedDuration ?? "unknown"} minutes)`,
          ]),
        ),
      },
    },
    missingInformation: [],
  };
};

// Validate that all choice IDs belong to the correct scope.
const validateDecisionScopeChoices = ({
  result,
  userContext,
  additionalContext,
}) => {
  if (result.intent !== "decision") return result;

  const choiceQuestion = Object.values(result.questions || {}).find(
    (question) => question?.type === "choice",
  );

  if (!choiceQuestion) return result;

  const criteria = choiceQuestion.criteria;

  if (!isPlainObject(criteria)) {
    throw new Error("Choice criteria must be an object.");
  }

  const choiceIds = Object.keys(criteria);

  if (
    result.decisionScope === "goal_only" ||
    result.decisionScope === "goal_and_task"
  ) {
    const activeGoalIds = new Set(
      getActiveGoals(userContext).map((goal) => String(goal.id)),
    );

    if (!choiceIds.every((id) => activeGoalIds.has(id))) {
      throw new Error("Goal-level decision contains invalid goal choices.");
    }

    return result;
  }

  if (result.decisionScope === "task_only") {
    const pendingTasks = getPendingTasks(userContext);

    const referencedTasks = pendingTasks.filter((task) =>
      choiceIds.includes(String(task.id)),
    );

    const inferredGoalIds = [
      ...new Set(referencedTasks.map(getTaskGoalId).filter(Boolean)),
    ];

    const goalId = additionalContext?.goalId
      ? String(additionalContext.goalId)
      : inferredGoalIds.length === 1
        ? inferredGoalIds[0]
        : null;

    const selectedGoal = getActiveGoals(userContext).find(
      (goal) => String(goal.id) === goalId,
    );

    if (!selectedGoal) {
      throw new Error("Task-level decision does not have a valid active goal.");
    }

    const validTaskIds = new Set(
      pendingTasks
        .filter((task) => getTaskGoalId(task) === goalId)
        .map((task) => String(task.id)),
    );

    if (!choiceIds.every((id) => validTaskIds.has(id))) {
      throw new Error("Task-level decision contains invalid task choices.");
    }

    if (referencedTasks.length !== choiceIds.length) {
      throw new Error(
        "Task-level decision references unknown or non-pending tasks.",
      );
    }

    return result;
  }

  if (result.decisionScope !== "none") {
    throw new Error("Unsupported decision scope.");
  }

  return result;
};

export const detectDecisionIntent = async ({
  messages,
  language = "auto",
  userContext = null,
  additionalContext = {},
}) => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error("Messages are required for intent detection.");
  }

  const generateIntent = async (retry = false) => {
    const response = await generateChatCompletion(
      [
        {
          role: "system",
          content: `${INTENT_SYSTEM_PROMPT}

Response language: ${language}

USER CONTEXT:
${JSON.stringify(userContext)}

ADDITIONAL CONTEXT:
${JSON.stringify(additionalContext)}

${
  retry
    ? `
CORRECTION:
Your previous response contained invalid Prism questions,
invalid choice IDs, or an invalid response structure.

Return the exact required JSON schema.
Use actual alternatives from the supplied context.
For task_only, use pending task IDs from one active goal.
For goal_only and goal_and_task, use active goal IDs.
Never mix goal IDs and task IDs.
`
    : ""
}`,
        },
        ...messages.slice(-10),
      ],
      {
        temperature: 0.1,
        maxTokens: 1500,
        reasoningEffort: "none",
        responseFormat: {
          type: "json_object",
        },
      },
    );

    let result;

    try {
      result = JSON.parse(response.content);
    } catch {
      throw new Error("Invalid JSON returned during intent detection.");
    }

    if (
      !VALID_INTENTS.has(result.intent) ||
      !VALID_DECISION_TYPES.has(result.decision_type) ||
      !VALID_DECISION_SCOPES.has(result.decision_scope) ||
      typeof result.reason !== "string" ||
      !isPlainObject(result.questions) ||
      !Array.isArray(result.missing_information)
    ) {
      throw new Error("Invalid decision-intent response structure.");
    }

    if (result.intent === "conversation") {
      return {
        intent: "conversation",
        reason: result.reason,
        decisionType: "none",
        decisionScope: "none",
        questions: {},
        missingInformation: [],
      };
    }

    if (result.intent === "insufficient_context") {
      return {
        intent: "insufficient_context",
        reason: result.reason,
        decisionType: "none",
        decisionScope: "none",
        questions: {},
        missingInformation: result.missing_information,
      };
    }

    if (
      result.intent === "decision" &&
      (result.decision_scope === "none" || !hasValidQuestions(result.questions))
    ) {
      throw new Error("Decision intent returned invalid Prism questions.");
    }

    const normalizedResult = {
      intent: result.intent,
      reason: result.reason,
      decisionType: result.decision_type,
      decisionScope: result.decision_scope,
      questions: result.questions,
      missingInformation: result.missing_information,
    };

    if (!userContext) {
      return normalizedResult;
    }

    const goalNormalizedResult = normalizePrioritizationIntent({
      result: normalizedResult,
      userContext,
      additionalContext,
    });

    const taskNormalizedResult = normalizeTaskOnlyIntent({
      result: goalNormalizedResult,
      userContext,
      additionalContext,
    });

    if (!hasValidQuestions(taskNormalizedResult.questions)) {
      throw new Error("Decision intent returned invalid Prism questions.");
    }

    return validateDecisionScopeChoices({
      result: taskNormalizedResult,
      userContext,
      additionalContext,
    });
  };

  try {
    return await generateIntent(false);
  } catch (error) {
    console.warn("Intent generation failed:", error.message);

    console.warn("Retrying decision intent generation...");

    try {
      return await generateIntent(true);
    } catch (retryError) {
      console.warn(
        "LLM retry failed. Attempting deterministic fallback:",
        retryError.message,
      );

      const fallback = buildPrioritizationFallback({
        userContext,
        additionalContext,
        messages,
      });

      if (fallback && hasValidQuestions(fallback.questions)) {
        // Validate only multi-option Prism questions.
        if (
          fallback.decisionScope === "task_only" ||
          fallback.decisionScope === "goal_only" ||
          fallback.decisionScope === "goal_and_task"
        ) {
          return validateDecisionScopeChoices({
            result: fallback,
            userContext,
            additionalContext,
          });
        }
      }

      return {
        intent: "insufficient_context",
        reason:
          "The available context is insufficient for a reliable decision.",
        decisionType: "none",
        decisionScope: "none",
        questions: {},
        missingInformation: [
          "Please provide a goal or clarify what you want to prioritize.",
        ],
      };
    }
  }
};
