
import Plan from "./plan.model.js";
import Task from "../tasks/task.model.js";

export const syncPlanCompletion = async (
  userId,
  taskId,
  dbSession
) => {
  const plans = await Plan.find({
    user: userId,
    tasks: taskId,
    status: {
      $in: ["approved", "active", "paused", "completed"],
    },
  }).session(dbSession);

  const results = [];

  for (const plan of plans) {
    const tasks = await Task.find({
      user: userId,
      _id: { $in: plan.tasks },
    }).session(dbSession);

    const allTasksExist = tasks.length === plan.tasks.length;

    const allTasksCompleted =
      allTasksExist &&
      tasks.length > 0 &&
      tasks.every((task) => task.status === "completed");

    if (allTasksCompleted) {
      plan.status = "completed";
      plan.completedAt = plan.completedAt || new Date();
    } else if (plan.status === "completed") {
      // A previously completed task was reopened.
      plan.status = "active";
      plan.completedAt = null;
    }

    // Preserve approved and paused statuses when the plan
    // is not yet complete.

    await plan.save({ session: dbSession });

    results.push({
      planId: plan._id,
      status: plan.status,
      completedAt: plan.completedAt,
    });
  }

  return results;
};
