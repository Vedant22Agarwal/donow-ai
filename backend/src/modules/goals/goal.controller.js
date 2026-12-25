
import mongoose from "mongoose";
import Goal from "./goal.model.js";
import Task from "../tasks/task.model.js";

const allowedCategories = [
  "career",
  "education",
  "personal",
  "health",
  "finance",
  "other",
];

const allowedPriorities = ["low", "medium", "high"];

const allowedStatuses = [
  "active",
  "completed",
  "paused",
  "archived",
];

const isValidId = (id) => mongoose.isValidObjectId(id);

const isValidDate = (date) => {
  if (date === null) return true;
  return !Number.isNaN(new Date(date).getTime());
};

// CREATE GOAL
export const createGoal = async (req, res) => {
  try {
    const {
      title,
      description = "",
      category = "other",
      priority = "medium",
      deadline = null,
    } = req.body ?? {};

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Goal title is required",
      });
    }

    if (title.trim().length > 150) {
      return res.status(400).json({
        success: false,
        message: "Goal title cannot exceed 150 characters",
      });
    }

    if (typeof description !== "string" || description.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal description",
      });
    }

    if (!allowedCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal category",
      });
    }

    if (!allowedPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal priority",
      });
    }

    if (!isValidDate(deadline)) {
      return res.status(400).json({
        success: false,
        message: "Invalid deadline",
      });
    }

    const goal = await Goal.create({
      user: req.user._id,
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      deadline,
    });

    return res.status(201).json({
      success: true,
      message: "Goal created successfully",
      goal,
    });
  } catch (error) {
    console.error("Create goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create goal",
    });
  }
};

// GET ALL GOALS

export const getGoals = async (req, res) => {
  try {
    const {
      status,
      category,
      priority,
      search,
      sortBy = "createdAt",
      order = "desc",
      page = 1,
      limit = 10,
    } = req.query;

    // Validate filters
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status filter",
      });
    }

    if (category && !allowedCategories.includes(category)) {
      return res.status(400).json({
        success: false,
        message: "Invalid category filter",
      });
    }

    if (priority && !allowedPriorities.includes(priority)) {
      return res.status(400).json({
        success: false,
        message: "Invalid priority filter",
      });
    }

    // Validate sorting
    const allowedSortFields = [
      "createdAt",
      "updatedAt",
      "deadline",
      "priority",
      "title",
    ];

    if (!allowedSortFields.includes(sortBy)) {
      return res.status(400).json({
        success: false,
        message: "Invalid sort field",
      });
    }

    if (!["asc", "desc"].includes(order)) {
      return res.status(400).json({
        success: false,
        message: "Order must be asc or desc",
      });
    }

    // Validate pagination
    const pageNumber = Number(page);
    const limitNumber = Number(limit);

    if (
      !Number.isInteger(pageNumber) ||
      !Number.isInteger(limitNumber) ||
      pageNumber < 1 ||
      limitNumber < 1 ||
      limitNumber > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid pagination values",
      });
    }

    // Build query
    const query = {
      user: req.user._id,
    };

    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;

    if (search) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      query.title = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    // Sorting
    const sort = {
      [sortBy]: order === "asc" ? 1 : -1,
    };

    const skip = (pageNumber - 1) * limitNumber;

    // Fetch goals and total count concurrently
    const [goals, totalGoals] = await Promise.all([
      Goal.find(query)
        .sort(sort)
        .skip(skip)
        .limit(limitNumber),

      Goal.countDocuments(query),
    ]);

    const totalPages = Math.ceil(totalGoals / limitNumber);

    return res.status(200).json({
      success: true,
      count: goals.length,
      totalGoals,
      pagination: {
        currentPage: pageNumber,
        limit: limitNumber,
        totalPages,
        hasNextPage: pageNumber < totalPages,
        hasPreviousPage: pageNumber > 1,
      },
      goals,
    });
  } catch (error) {
    console.error("Get goals error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch goals",
    });
  }
};


// GET SINGLE GOAL
export const getGoalById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal ID",
      });
    }

    const goal = await Goal.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    return res.status(200).json({
      success: true,
      goal,
    });
  } catch (error) {
    console.error("Get goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch goal",
    });
  }
};

// UPDATE GOAL
export const updateGoal = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal ID",
      });
    }

    const allowedFields = [
      "title",
      "description",
      "category",
      "priority",
      "status",
      "deadline",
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
        updates.title.trim().length > 150
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal title",
      });
    }

    if (
      updates.description !== undefined &&
      (
        typeof updates.description !== "string" ||
        updates.description.length > 1000
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal description",
      });
    }

    if (
      updates.category !== undefined &&
      !allowedCategories.includes(updates.category)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal category",
      });
    }

    if (
      updates.priority !== undefined &&
      !allowedPriorities.includes(updates.priority)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal priority",
      });
    }

    if (
      updates.status !== undefined &&
      !allowedStatuses.includes(updates.status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal status",
      });
    }

    if (
      updates.deadline !== undefined &&
      !isValidDate(updates.deadline)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid deadline",
      });
    }

    if (updates.title !== undefined) {
      updates.title = updates.title.trim();
    }

    if (updates.description !== undefined) {
      updates.description = updates.description.trim();
    }

    const existingGoal = await Goal.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!existingGoal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    if (updates.status === "completed") {
      updates.completedAt = existingGoal.completedAt || new Date();
    } else if (updates.status !== undefined) {
      updates.completedAt = null;
    }

    const goal = await Goal.findOneAndUpdate(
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
      message: "Goal updated successfully",
      goal,
    });
  } catch (error) {
    console.error("Update goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update goal",
    });
  }
};

// DELETE GOAL
export const deleteGoal = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid goal ID",
      });
    }

    const goal = await Goal.findOne({
      _id: id,
      user: req.user._id,
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Goal not found",
      });
    }

    // Delete all tasks associated with this goal
    await Task.deleteMany({
      goal: goal._id,
      user: req.user._id,
    });

    // Delete the goal
    await goal.deleteOne();

    return res.status(200).json({
      success: true,
      message: "Goal and associated tasks deleted successfully",
    });
  } catch (error) {
    console.error("Delete goal error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
