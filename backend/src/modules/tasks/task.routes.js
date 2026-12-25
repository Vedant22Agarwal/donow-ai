import express from "express";

import {
  createTask,
  getTasks,
  getTasksByGoal,
  getTaskById,
  updateTask,
  deleteTask,
} from "./task.controller.js";

import protect from "../../middleware/auth.middleware.js";

const router = express.Router();

router.use(protect);

router.post("/", createTask);
router.get("/", getTasks);
router.get("/goal/:goalId", getTasksByGoal);
router.get("/:id", getTaskById);
router.put("/:id", updateTask);
router.delete("/:id", deleteTask);

export default router;
