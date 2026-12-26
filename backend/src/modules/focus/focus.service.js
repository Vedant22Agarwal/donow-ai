import mongoose from "mongoose";
import Plan from "../planner/plan.model.js";
import Task from "../tasks/task.model.js";

const getSession = (plan, sessionId) => {
  const item = plan.schedule.id(sessionId);

  if (!item || item.type !== "task") {
    throw new Error("Scheduled task session not found");
  }

  return item;
};

const getElapsedMinutes = (startedAt, now = new Date()) => {
  return Math.max(
    0,
    Math.floor((now.getTime() - new Date(startedAt).getTime()) / 60000),
  );
};

const recalculateTaskDuration = async (plan, task, dbSession) => {
  const completedMinutes = plan.schedule
    .filter(
      (item) =>
        item.type === "task" && item.task?.toString() === task._id.toString(),
    )
    .reduce((total, item) => total + (item.actualDuration || 0), 0);

  task.actualDuration = completedMinutes;

  if (task.actualDuration >= task.estimatedDuration) {
    task.status = "completed";
    task.completedAt = task.completedAt || new Date();
  } else if (task.actualDuration > 0) {
    task.status = "in_progress";
    task.completedAt = null;
  } else {
    task.status = "todo";
    task.completedAt = null;
  }

  await task.save({ session: dbSession });
};

const updatePlanCompletion = async (plan, userId, dbSession) => {
  const allTasks = await Task.find({
    user: userId,
    _id: { $in: plan.tasks },
  }).session(dbSession);

  const allTasksCompleted =
    allTasks.length > 0 &&
    allTasks.every((task) => task.status === "completed");

  if (allTasksCompleted) {
    plan.status = "completed";
    plan.completedAt = new Date();
  }
};

export const startSession = async (userId, planId, sessionId) => {
  const dbSession = await mongoose.startSession();

  try {
    let result;

    await dbSession.withTransaction(async () => {
      const plan = await Plan.findOne({
        _id: planId,
        user: userId,
        status: { $in: ["approved", "active"] },
      }).session(dbSession);

      if (!plan) {
        throw new Error("Active plan not found");
      }

      const item = getSession(plan, sessionId);

      // Fetch and validate the task first.
      const task = await Task.findOne({
        _id: item.task,
        user: userId,
      }).session(dbSession);

      if (!task) {
        throw new Error("Task not found");
      }

      // Prevent restarting completed or cancelled tasks.
      if (["completed", "cancelled"].includes(task.status)) {
        throw new Error("Cannot start a completed or cancelled task");
      }

      if (item.status === "completed") {
        throw new Error("Completed sessions cannot be restarted");
      }

      if (item.status === "cancelled") {
        throw new Error("Cancelled sessions cannot be restarted");
      }

      // Validate session status after task validation.
      if (item.status !== "scheduled") {
        throw new Error("Only scheduled sessions can be started");
      }

      const anotherActiveSession = plan.schedule.find(
        (entry) =>
          entry.status === "active" && entry._id.toString() !== sessionId,
      );

      if (anotherActiveSession) {
        throw new Error("Another focus session is already active");
      }

      const now = new Date();

      item.status = "active";
      item.startedAt = now;
      if (!item.actualStartedAt) {
        item.actualStartedAt = now;
      }
      item.completedAt = null;

      plan.status = "active";

      if (!plan.startedAt) {
        plan.startedAt = now;
      }

      plan.completedAt = null;

      await plan.save({ session: dbSession });

      result = {
        planId: plan._id,
        sessionId: item._id,
        status: item.status,
        startedAt: item.startedAt,
        actualStartedAt: item.actualStartedAt,
      };
    });

    return result;
  } finally {
    await dbSession.endSession();
  }
};

export const pauseSession = async (userId, planId, sessionId) => {
  const dbSession = await mongoose.startSession();

  try {
    let result;

    await dbSession.withTransaction(async () => {
      const plan = await Plan.findOne({
        _id: planId,
        user: userId,
        status: "active",
      }).session(dbSession);

      if (!plan) {
        throw new Error("Active plan not found");
      }

      const item = getSession(plan, sessionId);

      if (item.status !== "active" || !item.startedAt) {
        throw new Error("Session is not active");
      }

      const now = new Date();

      item.actualDuration =
        (item.actualDuration || 0) + getElapsedMinutes(item.startedAt, now);

      item.status = "scheduled";
      item.startedAt = null;

      const task = await Task.findOne({
        _id: item.task,
        user: userId,
      }).session(dbSession);

      if (!task) {
        throw new Error("Task not found");
      }

      await recalculateTaskDuration(plan, task, dbSession);

      await plan.save({ session: dbSession });

      result = {
        planId: plan._id,
        sessionId: item._id,
        status: item.status,
        actualDuration: item.actualDuration,
      };
    });

    return result;
  } finally {
    await dbSession.endSession();
  }
};

export const resumeSession = startSession;

export const completeSession = async (userId, planId, sessionId) => {
  const dbSession = await mongoose.startSession();

  try {
    let result;

    await dbSession.withTransaction(async () => {
      const plan = await Plan.findOne({
        _id: planId,
        user: userId,
        status: "active",
      }).session(dbSession);

      if (!plan) {
        throw new Error("Active plan not found");
      }

      const item = getSession(plan, sessionId);

      if (item.status !== "active" || !item.startedAt) {
        throw new Error("Session is not active");
      }

      const now = new Date();

      item.actualDuration =
        (item.actualDuration || 0) + getElapsedMinutes(item.startedAt, now);

      item.status = "completed";
      item.completedAt = now;
      item.startedAt = null;

      const task = await Task.findOne({
        _id: item.task,
        user: userId,
      }).session(dbSession);

      if (!task) {
        throw new Error("Task not found");
      }

      await recalculateTaskDuration(plan, task, dbSession);

      // Mark the plan completed only when every task is completed.
      await updatePlanCompletion(plan, userId, dbSession);

      await plan.save({ session: dbSession });

      result = {
        planId: plan._id,
        sessionId: item._id,
        status: item.status,
        actualDuration: item.actualDuration,
        taskActualDuration: task.actualDuration,
        taskStatus: task.status,
        planStatus: plan.status,
      };
    });

    return result;
  } finally {
    await dbSession.endSession();
  }
};

export const getSessionTimerState = async (userId, planId, sessionId) => {
  const plan = await Plan.findOne({
    _id: planId,
    user: userId,
    status: { $in: ["approved", "active", "paused", "completed"] },
  });

  if (!plan) {
    throw new Error("Plan not found");
  }

  const item = getSession(plan, sessionId);

  const now = new Date();

  // Stored productive minutes from previous completed/paused runs.
  let elapsedMinutes = item.actualDuration || 0;

  // Include the current active run without modifying the database.
  if (item.status === "active" && item.startedAt) {
    elapsedMinutes += getElapsedMinutes(item.startedAt, now);
  }

  const remainingMinutes = Math.max(
    0,
    (item.duration || 0) - elapsedMinutes,
  );

  return {
    planId: plan._id,
    sessionId: item._id,
    sessionStatus: item.status,
    isRunning: item.status === "active",
    elapsedMinutes,
    remainingMinutes,
    scheduledDuration: item.duration,
    startedAt: item.startedAt,
    actualStartedAt: item.actualStartedAt,
    completedAt: item.completedAt,
    serverTime: now,
  };
};
