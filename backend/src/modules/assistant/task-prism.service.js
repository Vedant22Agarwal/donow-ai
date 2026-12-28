import { evaluateWithPrism } from "./prism.service.js";

const createError = (message, statusCode, code) =>
  Object.assign(new Error(message), { statusCode, code });

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const evaluateTasksWithPrism = async (taskContext) => {
  // 1. Validate task context.
  if (!isPlainObject(taskContext) || !isPlainObject(taskContext.goal)) {
    throw createError(
      "Valid task evaluation context is required.",
      400,
      "INVALID_TASK_CONTEXT",
    );
  }

  if (!Array.isArray(taskContext.tasks)) {
    throw createError("Task list is invalid.", 400, "INVALID_TASK_LIST");
  }

  // 2. Handle empty tasks.
  if (taskContext.tasks.length === 0) {
    return {
      status: "no_tasks",
      message: "No pending tasks found for the recommended goal.",
      recommendedTask: null,
      outcomes: [],
    };
  }
  if (taskContext.tasks.length === 1) {
    return {
      status: "single_task",
      message: "Only one pending task is available for this goal.",
      recommendedTask: taskContext.tasks[0],
      outcomes: [],
      metadata: null,
    };
  }

  // 3. Validate available time.
  const availableMinutes = taskContext.availableMinutes;

  if (
    availableMinutes !== null &&
    (!Number.isFinite(availableMinutes) || availableMinutes <= 0)
  ) {
    throw createError(
      "Available time must be a positive number.",
      400,
      "INVALID_AVAILABLE_TIME",
    );
  }

  // 4. Build task alternatives using actual task IDs.
  const criteria = Object.fromEntries(
    taskContext.tasks.map((task) => {
      const scheduledTime = task.scheduledAt
        ? new Date(task.scheduledAt).toLocaleString("en-IN", {
            timeZone: taskContext.timezone || "Asia/Kolkata",
            dateStyle: "medium",
            timeStyle: "short",
          })
        : "Not scheduled";

      return [
        String(task.id),
        [
          `Task: ${task.title}`,
          `Description: ${task.description || "Not provided"}`,
          `Priority: ${task.priority || "medium"}`,
          `Status: ${task.status}`,
          `Estimated duration: ${task.estimatedDuration ?? "Unknown"} minutes`,
          `Deadline category: ${task.deadlineCategory}`,
          `Schedule category: ${task.scheduleCategory}`,
          `Schedule status: ${task.scheduleStatus}`,
          `Scheduled time: ${scheduledTime}`,
        ].join(". "),
      ];
    }),
  );

  // 5. Build the Prism question.
  const question = {
    choice: {
      type: "choice",
      instructions: availableMinutes
        ? `Select the best task the user should work on first within ${availableMinutes} available minutes. Consider deadline urgency, priority, estimated duration, task status, and schedule status. Respect upcoming scheduled commitments. Do not automatically prefer unscheduled tasks; evaluate all relevant factors.`
        : "Select the best task the user should work on first. Consider deadline urgency, priority, estimated duration, task status, and schedule status. Respect upcoming scheduled commitments and evaluate all relevant factors.",
      criteria,
    },
  };

  // 6. Prepare evaluation state.
  const state = {
    decisionType: "task_selection",
    goal: taskContext.goal,
    availableMinutes,
    taskSummary: taskContext.taskSummary,
    tasks: taskContext.tasks,
    currentTime: new Date().toISOString(),
    timezone: taskContext.timezone || "Asia/Kolkata",
  };

  // 7. Evaluate with Prism.
  const evaluation = await evaluateWithPrism({
    state,
    questions: question,
  });

  if (
    !isPlainObject(evaluation?.answers) ||
    !isPlainObject(evaluation.answers.choice)
  ) {
    throw createError(
      "Prism returned an invalid task evaluation.",
      502,
      "INVALID_TASK_EVALUATION",
    );
  }

  const answer = evaluation.answers.choice;

  if (
    answer.type !== "choice" ||
    typeof answer.choice !== "string" ||
    !Object.hasOwn(criteria, answer.choice)
  ) {
    throw createError(
      "Prism selected an invalid task.",
      502,
      "INVALID_TASK_SELECTION",
    );
  }

  // 8. Resolve selected task.
  const recommendedTask = taskContext.tasks.find(
    (task) => String(task.id) === answer.choice,
  );

  return {
    status: "evaluated",

    goal: taskContext.goal,

    recommendedTask,

    confidence: answer.confidence ?? null,

    probabilities: answer.probabilities ?? null,

    metadata: {
      model: evaluation.model,
      usage: evaluation.usage,
      requestId: evaluation.requestId,
    },
  };
};
