
import mongoose from "mongoose";

import Plan from "./plan.model.js";
import Task from "../tasks/task.model.js";
import Goal from "../goals/goal.model.js";

export const approvePlan = async (userId, planId) => {
  const session = await mongoose.startSession();

  let approvedPlan;

  try {
    await session.withTransaction(async () => {
      // 1. Find the user's draft plan.
      const plan = await Plan.findOne({
        _id: planId,
        user: userId,
      }).session(session);

      if (!plan) {
        throw new Error("Plan not found");
      }

      if (plan.status !== "draft") {
        throw new Error("Only draft plans can be approved");
      }

      // 2. Verify the associated goal.
      const goal = await Goal.findOne({
        _id: plan.goal,
        user: userId,
        status: "active",
      }).session(session);

      if (!goal) {
        throw new Error("Active goal not found");
      }

      if (!plan.proposedTasks.length) {
        throw new Error("Plan has no proposed tasks");
      }

      // 3. Create actual Task documents.
      const createdTasks = [];

      for (let i = 0; i < plan.proposedTasks.length; i++) {
        const proposedTask = plan.proposedTasks[i];

        // Find the first scheduled session for this task.
        const firstSession = plan.schedule.find(
          (item) =>
            item.type === "task" &&
            item.title === proposedTask.title
        );

        const task = new Task({
          user: userId,
          goal: goal._id,

          title: proposedTask.title,
          description: proposedTask.description,
          priority: proposedTask.priority,

          status: "todo",

          estimatedDuration: proposedTask.estimatedDuration,
          actualDuration: 0,

          dueDate: goal.deadline ?? null,

          scheduledAt: firstSession?.scheduledAt ?? null,

          order: i,
          completedAt: null,
        });

        await task.save({ session });

        createdTasks.push(task);
      }

      // 4. Map scheduled sessions to their Task documents.
      const taskMap = new Map(
        createdTasks.map((task) => [task.title, task._id])
      );

      plan.schedule.forEach((item) => {
        if (item.type === "task") {
          item.task = taskMap.get(item.title) ?? null;
        }
      });

      // 5. Update the plan.
      plan.tasks = createdTasks.map((task) => task._id);
      plan.status = "approved";
      plan.approvedAt = new Date();

      await plan.save({ session });

      approvedPlan = plan;
    });

    return {
      planId: approvedPlan._id,
      status: approvedPlan.status,
      approvedAt: approvedPlan.approvedAt,
      totalTasks: approvedPlan.tasks.length,
      totalProductiveMinutes: approvedPlan.totalProductiveMinutes,
      totalBreakMinutes: approvedPlan.totalBreakMinutes,
    };
  } catch (error) {
    throw error;
  } finally {
    await session.endSession();
  }
};
