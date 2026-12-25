
import { z } from "zod";

const taskSchema = z.object({
  title: z.string().trim().min(3).max(200),
  description: z.string().trim().min(5).max(2000),
  priority: z.enum(["urgent", "high", "medium", "low"]),
  estimatedDuration: z
    .number()
    .int()
    .min(15)
    .max(180),
});

const plannerResponseSchema = z.object({
  tasks: z.array(taskSchema).min(1).max(50),
});

export const parseAIResponse = (content) => {
  try {
    // Remove markdown code fences if the model adds them.
    const cleanedContent = content
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const parsed = JSON.parse(cleanedContent);

    // Validate AI-generated data.
    const validation = plannerResponseSchema.safeParse(parsed);

    if (!validation.success) {
      throw new Error(
        validation.error.issues
          .map((issue) => {
            return `${issue.path.join(".")}: ${issue.message}`;
          })
          .join(", ")
      );
    }

    return validation.data.tasks;
  } catch (error) {
    throw new Error(
      `Failed to parse AI planner response: ${error.message}`
    );
  }
};
