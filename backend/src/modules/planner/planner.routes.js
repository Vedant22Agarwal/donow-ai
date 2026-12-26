import express from "express";
import {
  createPlan,
  approvePlanController,
  getPlans,
  getPlanById,
  reschedulePlanController,
} from "./planner.controller.js";
import protect from "../../middleware/auth.middleware.js";

const router = express.Router();

// All planner endpoints require authentication
router.use(protect);

router.post("/generate", createPlan);
router.post("/:planId/approve", approvePlanController);
router.patch("/:planId/reschedule", reschedulePlanController);
router.get("/", getPlans);
router.get("/:planId", getPlanById);

export default router;
