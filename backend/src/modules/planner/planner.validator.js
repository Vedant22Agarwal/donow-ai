import { z } from "zod";

export const createPlanSchema = z.object({
  goalId: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid goal ID"),

  durationDays: z.number().int().min(1).max(365),

  dailyAvailableMinutes: z.number().int().min(15).max(1440),

  workingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),

  additionalContext: z.string().max(2000).optional().default(""),

  timezone: z.string().default("Asia/Kolkata"),
});

export const updatePlanSchema = z
  .object({
    durationDays: z.number().int().min(1).max(365).optional(),

    dailyAvailableMinutes: z.number().int().min(15).max(1440).optional(),

    workingDays: z
      .array(z.number().int().min(0).max(6))
      .min(1)
      .max(7)
      .optional(),

    timezone: z.string().min(1).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });
