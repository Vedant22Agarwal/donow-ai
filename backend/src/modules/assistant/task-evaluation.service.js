const createError = (message, statusCode, code) =>
  Object.assign(new Error(message), { statusCode, code });

const isPlainObject = (value) =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const buildTaskEvaluationContext = ({
  recommendedGoal,
  userContext,
  additionalContext = {},
}) => {
  // 1. Validate inputs.
  if (!isPlainObject(recommendedGoal) || !recommendedGoal.id) {
    throw createError(
      "A valid recommended goal is required.",
      400,
      "INVALID_RECOMMENDED_GOAL",
    );
  }

  if (!isPlainObject(userContext)) {
    throw createError("User context is required.", 400, "INVALID_USER_CONTEXT");
  }

  if (!isPlainObject(additionalContext)) {
    throw createError(
      "Additional context must be an object.",
      400,
      "INVALID_CONTEXT",
    );
  }

  if (!Array.isArray(userContext.tasks?.all)) {
    throw createError(
      "User tasks are unavailable.",
      400,
      "INVALID_TASK_CONTEXT",
    );
  }

  // 2. Verify the recommended goal belongs to the user's active goals.
  const goal = userContext.goals.find(
    (item) =>
      String(item.id) === String(recommendedGoal.id) &&
      item.status === "active",
  );

  if (!goal) {
    throw createError(
      "Recommended goal was not found or is no longer active.",
      404,
      "GOAL_NOT_FOUND",
    );
  }

  // 3. Select tasks belonging to the recommended goal.
  const relevantTasks = userContext.tasks.all.filter(
    (task) =>
      task.goal &&
      String(task.goal.id) === String(goal.id) &&
      ["todo", "in_progress"].includes(task.status),
  );

  // 4. Read available time.
  const availableMinutes = additionalContext.availableMinutes;

  if (
    availableMinutes !== undefined &&
    (!Number.isFinite(availableMinutes) || availableMinutes <= 0)
  ) {
    throw createError(
      "Available minutes must be a positive number.",
      400,
      "INVALID_AVAILABLE_TIME",
    );
  }

  // 5. Build compact task evaluation context.
  const tasks = relevantTasks.map((task) => ({
    id: task.id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    status: task.status,
    estimatedDuration: task.estimatedDuration,
    actualDuration: task.actualDuration,
    dueDate: task.dueDate,
    scheduledAt: task.scheduledAt,
    deadlineCategory: task.deadlineCategory,
    scheduleCategory: task.scheduleCategory,
    scheduleStatus: task.scheduleStatus,
  }));

  return {
    goal: {
      id: goal.id,
      title: goal.title,
      description: goal.description,
      category: goal.category,
      priority: goal.priority,
      deadline: goal.deadline,
    },

    availableMinutes: availableMinutes ?? null,

    tasks,

    taskSummary: {
      total: tasks.length,
      overdue: tasks.filter((task) => task.deadlineCategory === "overdue")
        .length,
      dueToday: tasks.filter((task) => task.deadlineCategory === "due_today")
        .length,
      upcoming: tasks.filter((task) => task.deadlineCategory === "upcoming")
        .length,
      withoutDeadline: tasks.filter(
        (task) => task.deadlineCategory === "unscheduled",
      ).length,
      scheduled: tasks.filter((task) => task.scheduleCategory === "scheduled")
        .length,
      unscheduled: tasks.filter(
        (task) => task.scheduleCategory === "unscheduled",
      ).length,
      upcomingSchedule: tasks.filter(
        (task) => task.scheduleStatus === "upcoming",
      ).length,
      activeSchedule: tasks.filter((task) => task.scheduleStatus === "active")
        .length,
      missedSchedule: tasks.filter((task) => task.scheduleStatus === "missed")
        .length,
      inProgress: tasks.filter((task) => task.status === "in_progress").length,
      todo: tasks.filter((task) => task.status === "todo").length,
    },
    generatedAt: userContext.generatedAt,
    timezone: userContext.timezone,
  };
};
