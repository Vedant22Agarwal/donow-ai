import mongoose from "mongoose";

import { createPlanSchema } from "./planner.validator.js";
import { generatePlan } from "./planner.service.js";
import { approvePlan } from "./planner.approval.service.js";

import Plan from "./plan.model.js";

export const createPlan = async (req, res) => {
  try {
    // 1. Validate request body.
    const validation = createPlanSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid planning input",
        errors: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      });
    }

    // 2. Generate and save proposed plan as draft.
    const plan = await generatePlan(req.user._id, validation.data);

    // 3. Return proposed plan.
    return res.status(201).json({
      success: true,
      message: "Plan generated successfully",
      plan,
    });
  } catch (error) {
    console.error("\n========== PLANNER ERROR ==========");
    console.error("Message:", error.message);
    console.error("Stack:", error.stack);
    console.error("===================================\n");

    if (error.message === "Active goal not found") {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    if (
      error.message === "AI-generated tasks exceed the available planning time"
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (error.message.startsWith("Failed to parse AI planner response:")) {
      return res.status(502).json({
        success: false,
        message: "AI returned an invalid task response",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to generate plan",
    });
  }
};


export const approvePlanController = async (req, res) => {
  try {
    const { planId } = req.params;

    // 1. Validate plan ID.
    if (!mongoose.Types.ObjectId.isValid(planId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID",
      });
    }

    // 2. Approve plan and create Task documents.
    const result = await approvePlan(req.user._id, planId);

    // 3. Return approval result.
    return res.status(200).json({
      success: true,
      message: "Plan approved successfully",
      plan: result,
    });
  } catch (error) {
    console.error("\n========== PLAN APPROVAL ERROR ==========");
    console.error("Message:", error.message);
    console.error("Stack:", error.stack);
    console.error("=========================================\n");

    if (error.message === "Plan not found") {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    if (
      error.message === "Only draft plans can be approved" ||
      error.message === "Active goal not found" ||
      error.message === "Plan has no proposed tasks"
    ) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to approve plan",
    });
  }
};

export const getPlans = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    // 1. Validate pagination.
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
        message: "Invalid pagination parameters",
      });
    }

    // 2. Build query.
    const query = {
      user: req.user._id,
    };

    if (status) {
      const allowedStatuses = [
        "draft",
        "approved",
        "active",
        "completed",
        "paused",
        "cancelled",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid plan status",
        });
      }

      query.status = status;
    }

    // 3. Fetch plans and total count.
    const skip = (pageNumber - 1) * limitNumber;

    const [plans, totalPlans] = await Promise.all([
      Plan.find(query)
        .populate("goal", "title category priority")
        .populate(
          "tasks",
          "title description priority status estimatedDuration",
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNumber)
        .lean(),

      Plan.countDocuments(query),
    ]);

    // 4. Return results.
    return res.status(200).json({
      success: true,
      message: "Plans retrieved successfully",
      pagination: {
        totalPlans,
        currentPage: pageNumber,
        totalPages: Math.ceil(totalPlans / limitNumber),
        limit: limitNumber,
      },
      plans,
    });
  } catch (error) {
    console.error("Get plans error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve plans",
    });
  }
};

export const getPlanById = async (req, res) => {
  try {
    const { planId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(planId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan ID",
      });
    }

    const plan = await Plan.findOne({
      _id: planId,
      user: req.user._id,
    })
      .populate("goal", "title description category priority deadline")
      .populate(
        "tasks",
        "title description priority status estimatedDuration actualDuration scheduledAt completedAt",
      )
      .populate("schedule.task", "title status priority")
      .lean();

    if (!plan) {
      return res.status(404).json({
        success: false,
        message: "Plan not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan retrieved successfully",
      plan,
    });
  } catch (error) {
    console.error("Get plan by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve plan",
    });
  }
};
