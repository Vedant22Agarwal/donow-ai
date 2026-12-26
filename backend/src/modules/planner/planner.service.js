import mongoose from "mongoose";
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

  const goal = await Goal.findOne({
    _id: goalId,
    user: userId,
    status: "active",
  });

  if (!goal) {
    throw new Error("Active goal not found");
  }

  const totalAvailableMinutes =
    durationDays * (workingDays.length / 7) * dailyAvailableMinutes;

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

  const aiResponse = await generateTasksWithAI(planningContext);
  const tasks = parseAIResponse(aiResponse);

  const totalTaskMinutes = tasks.reduce(
    (total, task) => total + task.estimatedDuration,
    0,
  );

  if (totalTaskMinutes > totalAvailableMinutes) {
    throw new Error("AI-generated tasks exceed the available planning time");
  }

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

  const schedule = schedulingResult.schedule.map((item) => ({
    type: item.type,
    task: null,
    title: item.type === "task" ? item.taskTitle : item.title,
    scheduledAt: item.scheduledAt,
    scheduledEndAt: item.scheduledEndAt,
    duration: item.type === "task" ? item.estimatedDuration : item.duration,
    ...(item.type === "task" && {
      priority: item.priority,
    }),
  }));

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

// Calculate productive minutes for one schedule entry.
const getSessionProductiveMinutes = (item, now = new Date()) => {
  if (item.status === "completed" || item.status === "scheduled") {
    return item.actualDuration ?? 0;
  }

  if (item.status === "active") {
    if (!item.startedAt) {
      return item.actualDuration ?? 0;
    }

    const elapsed = Math.max(
      0,
      Math.floor((now.getTime() - new Date(item.startedAt).getTime()) / 60000),
    );

    return (item.actualDuration ?? 0) + elapsed;
  }

  return 0;
};

// Calculate actual work already completed on a task.
const getTaskCompletedMinutes = (task, schedule, now = new Date()) => {
  const taskSessions = schedule.filter(
    (item) =>
      item.type === "task" && item.task?.toString() === task._id.toString(),
  );

  const sessionMinutes = taskSessions.reduce(
    (sum, item) => sum + getSessionProductiveMinutes(item, now),
    0,
  );

  return Math.max(task.actualDuration || 0, sessionMinutes);
};

// Calculate remaining capacity in preserved paused/active sessions.
const getPreservedSessionCapacity = (task, schedule, now = new Date()) => {
  return schedule
    .filter(
      (item) =>
        item.type === "task" &&
        item.task?.toString() === task._id.toString() &&
        (item.status === "active" ||
          (item.status === "scheduled" && (item.actualDuration || 0) > 0)),
    )
    .reduce((total, item) => {
      const alreadyWorked = getSessionProductiveMinutes(item, now);
      const remainingCapacity = Math.max(0, item.duration - alreadyWorked);

      return total + remainingCapacity;
    }, 0);
};

export const reschedulePlan = async (userId, planId, updates) => {
  const session = await mongoose.startSession();

  try {
    let result;

    await session.withTransaction(async () => {
      const plan = await Plan.findOne({
        _id: planId,
        user: userId,
      }).session(session);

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

      const now = new Date();

      // Preserve completed, active and partially completed paused sessions.
      const preservedSchedule = plan.schedule.filter((item) => {
        if (item.status === "completed" || item.status === "active") {
          return true;
        }

        return (
          item.type === "task" &&
          item.status === "scheduled" &&
          (item.actualDuration || 0) > 0
        );
      });

      // Active sessions reserve their existing calendar intervals.
      const reservedIntervals = preservedSchedule
        .filter(
          (item) =>
            item.status === "active" ||
            (item.status === "scheduled" &&
              item.type === "task" &&
              (item.actualDuration || 0) > 0),
        )
        .map((item) => ({
          start: item.scheduledAt,
          end: item.scheduledEndAt,
        }));

      const allTasks = await Task.find({
        _id: { $in: plan.tasks },
        user: userId,
      })
        .sort({ order: 1 })
        .session(session);

      // Calculate work that still needs a new scheduled session.
      const remainingTasks = allTasks
        .filter((task) => !["completed", "cancelled"].includes(task.status))
        .map((task) => {
          const completedMinutes = getTaskCompletedMinutes(
            task,
            plan.schedule,
            now,
          );

          const preservedCapacity = getPreservedSessionCapacity(
            task,
            plan.schedule,
            now,
          );

          const remainingMinutes = Math.max(
            0,
            task.estimatedDuration - completedMinutes - preservedCapacity,
          );

          return {
            taskId: task._id.toString(),
            title: task.title,
            description: task.description,
            priority: task.priority,
            estimatedDuration: remainingMinutes,
          };
        })
        .filter((task) => task.estimatedDuration > 0);

      // Default scheduling result when no new sessions are required.
      let schedulingResult = {
        success: true,
        schedule: [],
        totalScheduledTasks: 0,
        totalProductiveMinutes: 0,
        totalBreakMinutes: 0,
      };

      if (remainingTasks.length > 0) {
        const taskByTitle = new Map();

        for (const task of remainingTasks) {
          if (taskByTitle.has(task.title)) {
            throw new Error(`Duplicate task title found: ${task.title}`);
          }

          taskByTitle.set(task.title, task);
        }

        schedulingResult = scheduleTasks({
          tasks: remainingTasks.map((task) => ({
            title: task.title,
            description: task.description,
            priority: task.priority,
            estimatedDuration: task.estimatedDuration,
          })),
          durationDays,
          dailyAvailableMinutes,
          workingDays,
          timezone,
          reservedIntervals,
        });

        if (!schedulingResult.success) {
          throw new Error(
            schedulingResult.message || "Failed to reschedule plan",
          );
        }

        // Validate generated task sessions.
        schedulingResult.schedule.forEach((item) => {
          if (item.type === "break") {
            return;
          }

          const matchingTask = taskByTitle.get(item.taskTitle);

          if (!matchingTask) {
            throw new Error(
              `Could not match scheduled task: ${item.taskTitle}`,
            );
          }
        });
      }

      const taskByTitle = new Map(
        remainingTasks.map((task) => [task.title, task]),
      );

      // Convert generated sessions into Plan schedule entries.
      const newSchedule = schedulingResult.schedule.map((item) => {
        if (item.type === "break") {
          return {
            type: "break",
            task: null,
            title: item.title,
            scheduledAt: item.scheduledAt,
            scheduledEndAt: item.scheduledEndAt,
            duration: item.duration,
            status: "scheduled",
          };
        }

        const matchingTask = taskByTitle.get(item.taskTitle);

        return {
          type: "task",
          task: new mongoose.Types.ObjectId(matchingTask.taskId),
          title: item.taskTitle,
          scheduledAt: item.scheduledAt,
          scheduledEndAt: item.scheduledEndAt,
          duration: item.estimatedDuration,
          priority: item.priority,
          status: "scheduled",
        };
      });

      const updatedSchedule = [
        ...preservedSchedule.map((item) => item.toObject()),
        ...newSchedule,
      ].sort(
        (a, b) =>
          new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime(),
      );

      // Synchronize each task's next scheduled time.
      const earliestSchedule = new Map();

      for (const item of updatedSchedule) {
        if (item.type !== "task") continue;

        if (
          item.status === "completed" ||
          item.status === "cancelled" ||
          (item.status === "scheduled" && (item.actualDuration || 0) > 0)
        ) {
          continue;
        }

        const taskId = item.task.toString();
        const existing = earliestSchedule.get(taskId);

        if (!existing || new Date(item.scheduledAt) < new Date(existing)) {
          earliestSchedule.set(taskId, item.scheduledAt);
        }
      }

      for (const task of allTasks) {
        if (task.status === "cancelled") {
          continue;
        }

        const actualMinutes = getTaskCompletedMinutes(task, plan.schedule, now);

        task.actualDuration = actualMinutes;

        if (actualMinutes >= task.estimatedDuration) {
          task.status = "completed";
          task.completedAt = task.completedAt || now;
        } else if (actualMinutes > 0) {
          task.status = "in_progress";
          task.completedAt = null;
        } else {
          task.status = "todo";
          task.completedAt = null;
        }

        task.scheduledAt = earliestSchedule.get(task._id.toString()) ?? null;

        await task.save({ session });
      }

      // Calculate preserved productive and break minutes.
      const preservedProductiveMinutes = preservedSchedule
        .filter((item) => item.type === "task")
        .reduce((sum, item) => {
          if (item.status === "completed") {
            return sum + (item.actualDuration || 0);
          }

          return (
            sum +
            Math.max(item.duration || 0, getSessionProductiveMinutes(item, now))
          );
        }, 0);

      const preservedBreakMinutes = preservedSchedule
        .filter((item) => item.type === "break")
        .reduce((sum, item) => sum + (item.duration || 0), 0);

      // Fetch the goal title so the plan title stays synchronized.
      const goal = await Goal.findById(plan.goal)
        .select("title")
        .session(session);

      // Update plan settings and title.
      plan.durationDays = durationDays;
      plan.dailyAvailableMinutes = dailyAvailableMinutes;
      plan.workingDays = workingDays;
      plan.timezone = timezone;
      plan.title = `${goal?.title || "Goal"} - ${durationDays}-day plan`;
      plan.schedule = updatedSchedule;

      plan.totalProductiveMinutes =
        preservedProductiveMinutes + schedulingResult.totalProductiveMinutes;

      plan.totalBreakMinutes =
        preservedBreakMinutes + schedulingResult.totalBreakMinutes;

      await plan.save({ session });

      result = {
        planId: plan._id,
        title: plan.title,
        status: plan.status,
        durationDays: plan.durationDays,
        dailyAvailableMinutes: plan.dailyAvailableMinutes,
        workingDays: plan.workingDays,
        totalProductiveMinutes: plan.totalProductiveMinutes,
        totalBreakMinutes: plan.totalBreakMinutes,
        schedule: plan.schedule,
      };
    });

    return result;
  } finally {
    await session.endSession();
  }
};
