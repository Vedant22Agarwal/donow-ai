import Goal from "../goals/goal.model.js";
import Task from "../tasks/task.model.js";
import Plan from "./plan.model.js";

import { scheduleTasks } from "./planner.scheduler.js";
import { generateTasksWithAI } from "../../ai/agents/planner.agent.js";
import { parseAIResponse } from "../../ai/utils/parse-ai-response.js";

export const generatePlan = async (userId, input) => {
  const {
    goalId,
    durationDays,
    dailyAvailableMinutes,
    workingDays,
    additionalContext,
    timezone = "Asia/Kolkata",
  } = input;

  // 1. Verify that the goal belongs to the authenticated user.
  const goal = await Goal.findOne({
    _id: goalId,
    user: userId,
    status: "active",
  });

  if (!goal) {
    throw new Error("Active goal not found");
  }

  // 2. Calculate available planning time.
  const totalAvailableMinutes =
    durationDays * (workingDays.length / 7) * dailyAvailableMinutes;

  // 3. Prepare context for Sarvam AI.
  const planningContext = {
    goal: {
      title: goal.title,
      description: goal.description,
      category: goal.category,
      priority: goal.priority,
      deadline: goal.deadline,
    },
    durationDays,
    dailyAvailableMinutes,
    workingDays,
    timezone,
    totalAvailableMinutes: Math.floor(totalAvailableMinutes),
    additionalContext,
  };

  // 4. Generate tasks using AI.
  const aiResponse = await generateTasksWithAI(planningContext);

  const tasks = parseAIResponse(aiResponse);

  // 5. Validate total estimated task duration.
  const totalTaskMinutes = tasks.reduce(
    (total, task) => total + task.estimatedDuration,
    0,
  );

  if (totalTaskMinutes > totalAvailableMinutes) {
    throw new Error("AI-generated tasks exceed the available planning time");
  }

  // 6. Generate schedule.
  const schedulingResult = scheduleTasks({
    tasks,
    durationDays,
    dailyAvailableMinutes,
    workingDays,
    timezone,
  });

  if (!schedulingResult.success) {
    throw new Error(
      schedulingResult.message || "Failed to schedule generated tasks",
    );
  }

  // 7. Convert scheduler output into Plan schema format.
  const schedule = schedulingResult.schedule.map((item) => ({
    type: item.type,

    // Task references will be added after approval.
    task: null,

    title: item.type === "task" ? item.taskTitle : item.title,

    scheduledAt: item.scheduledAt,
    scheduledEndAt: item.scheduledEndAt,

    duration: item.type === "task" ? item.estimatedDuration : item.duration,

    ...(item.type === "task" && {
      priority: item.priority,
    }),
  }));

  // 8. Save the generated proposal as a draft.
  const plan = await Plan.create({
    user: userId,
    goal: goal._id,
    title: `${goal.title} - ${durationDays}-day plan`,

    durationDays,
    dailyAvailableMinutes,
    workingDays,
    timezone,
    additionalContext,

    proposedTasks: tasks,

    tasks: [],

    schedule,

    totalProductiveMinutes: schedulingResult.totalProductiveMinutes,
    totalBreakMinutes: schedulingResult.totalBreakMinutes,

    status: "draft",
    approvedAt: null,
  });

  // 9. Return the saved draft.
  return {
    planId: plan._id,
    status: plan.status,

    planningContext,

    tasks: plan.proposedTasks,

    totalTaskMinutes,
    remainingMinutes: Math.floor(totalAvailableMinutes) - totalTaskMinutes,

    schedulingResult: {
      success: schedulingResult.success,
      schedule: schedulingResult.schedule,
      totalScheduledTasks: schedulingResult.totalScheduledTasks,
      totalBreakMinutes: schedulingResult.totalBreakMinutes,
      totalProductiveMinutes: schedulingResult.totalProductiveMinutes,
    },
  };
};

export const reschedulePlan = async (userId, planId, updates) => {
  const plan = await Plan.findOne({
    _id: planId,
    user: userId,
  });

  if (!plan) {
    throw new Error("Plan not found");
  }

  if (!["approved", "active", "paused"].includes(plan.status)) {
    throw new Error(
      "Only approved, active, or paused plans can be rescheduled",
    );
  }

  const durationDays = updates.durationDays ?? plan.durationDays;
  const dailyAvailableMinutes =
    updates.dailyAvailableMinutes ?? plan.dailyAvailableMinutes;
  const workingDays = updates.workingDays ?? plan.workingDays;
  const timezone = updates.timezone ?? plan.timezone;

  const tasks = await Task.find({
    _id: { $in: plan.tasks },
    user: userId,
    status: { $nin: ["completed", "cancelled"] },
  }).sort({ order: 1 });

  if (tasks.length === 0) {
    throw new Error("No pending tasks available for rescheduling");
  }

  const schedulingTasks = tasks.map((task) => ({
    title: task.title,
    description: task.description,
    priority: task.priority,
    estimatedDuration: task.estimatedDuration,
  }));

  const schedulingResult = scheduleTasks({
    tasks: schedulingTasks,
    durationDays,
    dailyAvailableMinutes,
    workingDays,
    timezone,
  });

  if (!schedulingResult.success) {
    throw new Error(schedulingResult.message || "Failed to reschedule plan");
  }

  const updatedSchedule = schedulingResult.schedule.map((item) => {
    if (item.type === "break") {
      return {
        type: "break",
        task: null,
        title: item.title,
        scheduledAt: item.scheduledAt,
        scheduledEndAt: item.scheduledEndAt,
        duration: item.duration,
      };
    }

    const matchingTask = tasks.find((task) => task.title === item.taskTitle);

    return {
      type: "task",
      task: matchingTask?._id ?? null,
      title: item.taskTitle,
      scheduledAt: item.scheduledAt,
      scheduledEndAt: item.scheduledEndAt,
      duration: item.estimatedDuration,
      priority: item.priority,
    };
  });

  plan.durationDays = durationDays;
  plan.dailyAvailableMinutes = dailyAvailableMinutes;
  plan.workingDays = workingDays;
  plan.timezone = timezone;
  plan.schedule = updatedSchedule;
  plan.totalProductiveMinutes = schedulingResult.totalProductiveMinutes;
  plan.totalBreakMinutes = schedulingResult.totalBreakMinutes;

  await plan.save();

  return {
    planId: plan._id,
    status: plan.status,
    durationDays: plan.durationDays,
    dailyAvailableMinutes: plan.dailyAvailableMinutes,
    workingDays: plan.workingDays,
    totalProductiveMinutes: plan.totalProductiveMinutes,
    totalBreakMinutes: plan.totalBreakMinutes,
    schedule: plan.schedule,
  };
};
