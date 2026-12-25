
import mongoose from "mongoose";
import Task from "./task.model.js";
import Goal from "../goals/goal.model.js";

const allowedPriorities = ["low", "medium", "high", "urgent"];

const allowedStatuses = [
  "todo",
  "in_progress",
  "completed",
  "cancelled",
];

const isValidId = (id) => mongoose.isValidObjectId(id);

const isValidDate = (date) => {
  if (date === null) return true;
  return !Number.isNaN(new Date(date).getTime());
};

// CREATE TASK
export const createTask = async (req, res) => {
  try {
    const {
      goal,
      title,
      description = "",
      priority = "medium",
      estimatedDuration = 30,
      dueDate = null,
      scheduledAt = null,
      order = 0,
    } = req.body ?? {};

    if (!goal || !isValidId(goal)) {
      return res.status(400).json({
        success: false,
        message: "A valid goal ID is required",
      });
    }

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Task title is required",
      });
    }

    if (title.trim().length > 200) {
      return res.status(400).json({
        success: false,
        message: "Task title cannot exceed 200 characters",
      });
    }

    if (typeof description !== "string" || description.length > 2000) {
      return res.status(400).json({
        success: false,
        message: "Invalid task description",
      });
    }

    if (!allowedPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task priority",
      });
    }

    if (
      !Number.isInteger(estimatedDuration) ||
      estimatedDuration < 1
    ) {
      return res.status(400).json({
        success: false,
        message: "Estimated duration must be a positive integer",
      });
    }

    if (!isValidDate(dueDate) || !isValidDate(scheduledAt)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task date",
      });
    }

    if (!Number.isInteger(order) || order < 0) {
      return res.status(400).json({
        success: false,
        message: "Order must be a non-negative integer",
      });
    }

    // Verify that the goal belongs to the authenticated user
    const existingGoal = await Goal.findOne({
      _id: goal,
      user: req.user._id,
    });

    if (!existingGoal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    const task = await Task.create({
      user: req.user._id,
      goal,
      title: title.trim(),
      description: description.trim(),
      priority,
      estimatedDuration,
      dueDate,
      scheduledAt,
      order,
    });

    return res.status(201).json({
      success: true,
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    console.error("Create task error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create task",
    });
  }
};

// GET ALL TASKS
export const getTasks = async (req, res) => {
  try {
    const tasks = await Task.find({
      user: req.user._id,
    })
      .populate("goal", "title category")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get tasks error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
    });
  }
};

// GET TASKS BY GOAL
export const getTasksByGoal = async (req, res) => {
  try {
    const { goalId } = req.params;

    if (!isValidId(goalId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal ID",
      });
    }

    const existingGoal = await Goal.findOne({
      _id: goalId,
      user: req.user._id,
    });

    if (!existingGoal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    const tasks = await Task.find({
      goal: goalId,
      user: req.user._id,
    }).sort({ order: 1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get tasks by goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch tasks",
    });
  }
};

// GET SINGLE TASK
export const getTaskById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOne({
      _id: id,
      user: req.user._id,
    }).populate("goal", "title category");

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      task,
    });
  } catch (error) {
    console.error("Get task error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch task",
    });
  }
};

// UPDATE TASK
export const updateTask = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "priority",
      "status",
      "estimatedDuration",
      "actualDuration",
      "dueDate",
      "scheduledAt",
      "order",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    if (
      updates.title !== undefined &&
      (
        typeof updates.title !== "string" ||
        !updates.title.trim() ||
        updates.title.trim().length > 200
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task title",
      });
    }

    if (
      updates.description !== undefined &&
      (
        typeof updates.description !== "string" ||
        updates.description.length > 2000
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task description",
      });
    }

    if (
      updates.priority !== undefined &&
      !allowedPriorities.includes(updates.priority)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task priority",
      });
    }

    if (
      updates.status !== undefined &&
      !allowedStatuses.includes(updates.status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task status",
      });
    }

    if (
      updates.estimatedDuration !== undefined &&
      (
        !Number.isInteger(updates.estimatedDuration) ||
        updates.estimatedDuration < 1
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid estimated duration",
      });
    }

    if (
      updates.actualDuration !== undefined &&
      (
        !Number.isInteger(updates.actualDuration) ||
        updates.actualDuration < 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid actual duration",
      });
    }

    if (
      updates.order !== undefined &&
      (
        !Number.isInteger(updates.order) ||
        updates.order < 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task order",
      });
    }

    if (
      (updates.dueDate !== undefined && !isValidDate(updates.dueDate)) ||
      (updates.scheduledAt !== undefined && !isValidDate(updates.scheduledAt))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid task date",
      });
    }

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (updates.description !== undefined) {
      updates.description = updates.description.trim();
    }

    const existingTask = await Task.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!existingTask) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    if (updates.status === "completed") {
      updates.completedAt = existingTask.completedAt || new Date();
    } else if (updates.status !== undefined) {
      updates.completedAt = null;
    }

    const task = await Task.findOneAndUpdate(
      {
        _id: id,
        user: req.user._id,
      },
      updates,
      {
        new: true,
        runValidators: true,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Task updated successfully",
      task,
    });
  } catch (error) {
    console.error("Update task error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update task",
    });
  }
};

// DELETE TASK
export const deleteTask = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid task ID",
      });
    }

    const task = await Task.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!task) {
      return res.status(404).json({
        success: false,
        message: "Task not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Task deleted successfully",
    });
  } catch (error) {
    console.error("Delete task error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete task",
    });
  }
};
