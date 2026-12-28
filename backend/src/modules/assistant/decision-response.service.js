
const getGoalTitle = (goal) =>
  goal?.title || goal?.name || "your selected goal";

const getTaskTitle = (task) =>
  task?.title || task?.name || "your recommended task";

const getDuration = (minutes) => {
  if (!Number.isFinite(minutes) || minutes <= 0) return null;

  if (minutes < 60) return `${minutes} minutes`;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  return remainingMinutes
    ? `${hours} hour(s) ${remainingMinutes} minutes`
    : `${hours} hour(s)`;
};

const getRecommendedGoal = (decision) => {
  if (decision?.recommendedGoal) {
    return decision.recommendedGoal;
  }

  const outcome = decision?.outcomes?.find(
    (item) => item?.recommendedGoal
  );

  return outcome?.recommendedGoal ?? null;
};

const getRecommendedTask = (decision, taskEvaluation) =>
  taskEvaluation?.recommendedTask ??
  decision?.recommendedTask ??
  null;

const formatClarification = (result) => {
  const missingInformation =
    result?.intent?.missingInformation ?? [];

  if (missingInformation.length > 0) {
    return (
      "I need a little more information before making a reliable recommendation.\n\n" +
      missingInformation.map((item) => `- ${item}`).join("\n")
    );
  }

  return "I need a little more information before I can recommend the best next step. Could you tell me a bit more about your goal?";
};

const formatNoTasks = (goal) => {
  const goalName = getGoalTitle(goal);

  return (
    `Your selected goal is **${goalName}**, but I couldn't find any pending tasks under it.\n\n` +
    "You can add a task to this goal, or tell me what you want to accomplish and I'll help break it down."
  );
};

const formatSingleTask = (task, goal) => {
  if (!task) {
    return formatNoTasks(goal);
  }

  const duration = getDuration(task.estimatedDuration);

  return (
    `You have one pending task available under **${getGoalTitle(goal)}**:\n\n` +
    `### ${getTaskTitle(task)}\n\n` +
    (task.description ? `${task.description}\n\n` : "") +
    (duration ? `**Estimated time:** ${duration}\n\n` : "") +
    "This is the next task I'd recommend working on."
  );
};

const formatDecision = (result) => {
  const decision = result.decision ?? {};
  const taskEvaluation = result.taskEvaluation;

  const recommendedGoal = getRecommendedGoal(decision);

  const recommendedTask = getRecommendedTask(
    decision,
    taskEvaluation
  );

  if (taskEvaluation?.status === "no_tasks") {
    return formatNoTasks(recommendedGoal);
  }

  if (taskEvaluation?.status === "single_task") {
    return formatSingleTask(recommendedTask, recommendedGoal);
  }

  const sections = [];

  if (recommendedGoal) {
    sections.push(
      `## Recommended goal\n\n**${getGoalTitle(recommendedGoal)}**`
    );

    if (recommendedGoal.description) {
      sections.push(recommendedGoal.description);
    }
  }

  if (recommendedTask) {
    const duration = getDuration(
      recommendedTask.estimatedDuration
    );

    sections.push(
      `## Your next task\n\n**${getTaskTitle(recommendedTask)}**` +
        (recommendedTask.description
          ? `\n\n${recommendedTask.description}`
          : "") +
        (duration ? `\n\n**Estimated time:** ${duration}` : "")
    );
  }

  if (decision.reason) {
    sections.push(
      `## Why this recommendation?\n\n${decision.reason}`
    );
  }

  if (sections.length === 0) {
    return "I've evaluated the available information, but couldn't generate a clear recommendation. Could you provide a little more context?";
  }

  return (
    "Here's what I recommend based on your current goals and tasks:\n\n" +
    sections.join("\n\n") +
    "\n\nWould you like to proceed with this recommendation?"
  );
};

export const composeDecisionResponse = (result) => {
  if (!result || typeof result !== "object") {
    throw new Error("A valid decision result is required.");
  }

  switch (result.status) {
    case "conversation":
      return null;

    case "needs_clarification":
      return formatClarification(result);

    case "no_tasks":
      return formatNoTasks(
        result.decision?.recommendedGoal
      );

    case "single_task":
      return formatSingleTask(
        getRecommendedTask(
          result.decision,
          result.taskEvaluation
        ),
        result.decision?.recommendedGoal
      );

    case "evaluated":
      return formatDecision(result);

    default:
      throw new Error(
        `Unsupported decision result status: ${result.status}`
      );
  }
};
