import Goal from "../goals/goal.model.js";
import Task from "../tasks/task.model.js";
import Plan from "../planner/plan.model.js";
import User from "../users/user.model.js";

const getStartOfDay = (date, timezone) => {
  const dateString = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

  return dateString;
};

const getDeadlineCategory = (date, today, timezone) => {
  if (!date) return "unscheduled";

  const value = new Date(date);

  if (Number.isNaN(value.getTime())) return "unscheduled";

  const deadline = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);

  if (deadline < today) return "overdue";
  if (deadline === today) return "due_today";

  return "upcoming";
};

const getScheduleStatus = (task, currentTime = new Date()) => {
  if (!task.scheduledAt) {
    return "unscheduled";
  }

  const scheduledStart = new Date(task.scheduledAt);

  if (Number.isNaN(scheduledStart.getTime())) {
    return "unscheduled";
  }

  const duration = Math.max(1, Number(task.estimatedDuration) || 30);

  const scheduledEnd = new Date(
    scheduledStart.getTime() + duration * 60 * 1000,
  );

  if (currentTime < scheduledStart) {
    return "upcoming";
  }

  if (currentTime <= scheduledEnd) {
    return "active";
  }

  return "missed";
};

export const buildDecisionContext = async (userId) => {
  if (!userId) {
    throw new Error("User ID is required to build decision context.");
  }

  const user = await User.findById(userId).select("preferences");

  if (!user) {
    throw new Error("User not found.");
  }

  const timezone = user.preferences?.timezone || "Asia/Kolkata";
  const today = getStartOfDay(new Date(), timezone);

  const [goals, tasks, plans] = await Promise.all([
    Goal.find({
      user: userId,
      status: "active",
    })
      .select("title description category priority deadline status")
      .lean(),

    Task.find({
      user: userId,
      status: { $in: ["todo", "in_progress"] },
    })
      .populate({
        path: "goal",
        select: "title category priority deadline status",
      })
      .select(
        "goal title description priority status estimatedDuration actualDuration dueDate scheduledAt order",
      )
      .sort({ order: 1, dueDate: 1 })
      .lean(),

    Plan.find({
      user: userId,
      status: { $in: ["approved", "active", "paused"] },
    })
      .populate({
        path: "goal",
        select: "title category priority deadline status",
      })
      .select(
        "goal title durationDays dailyAvailableMinutes workingDays timezone additionalContext status schedule totalProductiveMinutes totalBreakMinutes",
      )
      .lean(),
  ]);

  const categorizedTasks = {
    overdue: [],
    dueToday: [],
    upcoming: [],
    withoutDeadline: [],
    scheduled: [],
    unscheduled: [],
  };

  const formattedTasks = tasks.map((task) => {
    const deadlineCategory = getDeadlineCategory(task.dueDate, today, timezone);

    const scheduleCategory = task.scheduledAt ? "scheduled" : "unscheduled";

    const scheduleStatus = getScheduleStatus(task);

    const formattedTask = {
      id: task._id.toString(),
      goal: task.goal
        ? {
            id: task.goal._id.toString(),
            title: task.goal.title,
            category: task.goal.category,
            priority: task.goal.priority,
            deadline: task.goal.deadline,
          }
        : null,
      title: task.title,
      description: task.description,
      priority: task.priority,
      status: task.status,
      estimatedDuration: task.estimatedDuration,
      actualDuration: task.actualDuration,
      dueDate: task.dueDate,
      scheduledAt: task.scheduledAt,
      order: task.order,
      deadlineCategory,
      scheduleCategory,
      scheduleStatus,
    };
    if (deadlineCategory === "overdue") {
      categorizedTasks.overdue.push(formattedTask);
    } else if (deadlineCategory === "due_today") {
      categorizedTasks.dueToday.push(formattedTask);
    } else if (deadlineCategory === "upcoming") {
      categorizedTasks.upcoming.push(formattedTask);
    } else {
      categorizedTasks.withoutDeadline.push(formattedTask);
    }

    if (scheduleCategory === "scheduled") {
      categorizedTasks.scheduled.push(formattedTask);
    } else {
      categorizedTasks.unscheduled.push(formattedTask);
    }

    return formattedTask;
  });

  const formattedGoals = goals.map((goal) => ({
    id: goal._id.toString(),
    title: goal.title,
    description: goal.description,
    category: goal.category,
    priority: goal.priority,
    deadline: goal.deadline,
    status: goal.status,
  }));

  const formattedPlans = plans.map((plan) => ({
    id: plan._id.toString(),
    goal: plan.goal
      ? {
          id: plan.goal._id.toString(),
          title: plan.goal.title,
          category: plan.goal.category,
          priority: plan.goal.priority,
        }
      : null,
    title: plan.title,
    status: plan.status,
    durationDays: plan.durationDays,
    dailyAvailableMinutes: plan.dailyAvailableMinutes,
    workingDays: plan.workingDays,
    timezone: plan.timezone || timezone,
    additionalContext: plan.additionalContext,
    totalProductiveMinutes: plan.totalProductiveMinutes,
    totalBreakMinutes: plan.totalBreakMinutes,
    schedule: plan.schedule.map((item) => ({
      type: item.type,
      task: item.task?.toString() || null,
      title: item.title,
      scheduledAt: item.scheduledAt,
      scheduledEndAt: item.scheduledEndAt,
      duration: item.duration,
      priority: item.priority,
      status: item.status,
      actualDuration: item.actualDuration,
      completedAt: item.completedAt,
    })),
  }));

  return {
    generatedAt: new Date().toISOString(),
    today,
    timezone,
    language: user.preferences?.language || "en",

    goals: formattedGoals,

    tasks: {
      total: formattedTasks.length,
      all: formattedTasks,

      overdue: categorizedTasks.overdue,
      dueToday: categorizedTasks.dueToday,
      upcoming: categorizedTasks.upcoming,
      withoutDeadline: categorizedTasks.withoutDeadline,

      scheduled: categorizedTasks.scheduled,
      unscheduled: categorizedTasks.unscheduled,
    },

    plans: formattedPlans,
  };
};
