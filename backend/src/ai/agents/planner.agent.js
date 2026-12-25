import { generateChatCompletion } from "../../config/sarvam.client.js";

const systemPrompt = `
You are the Planner Agent of DoNow AI.

Convert the user's goal into practical, actionable tasks.

RULES:

1. Generate exactly 4 meaningful tasks.
2. Every task must have a specific title.
3. Every task must have a useful description.
4. Priority must be urgent, high, medium, or low.
5. Duration must be an integer between 15 and 180 minutes.
6. Consider the user's deadline and available time.
7. Avoid vague tasks.
8. Make tasks specific, measurable and achievable.
9. Do not generate duplicate tasks.
10. Keep descriptions concise.
11. Ensure the task title and description have consistent quantities.
12. Every task must be achievable within its estimated duration.
13. Do not make unrealistic claims about the number of problems, projects, or topics that can be completed.
14. Make each task represent a meaningful milestone.
15. Avoid combining unrelated subjects into one task.

Return a JSON object with exactly this structure:

{
  "tasks": [
    {
      "title": "Solve graph problems",
      "description": "Practice BFS, DFS and shortest path problems.",
      "priority": "high",
      "estimatedDuration": 60
    }
  ]
}

Do not include markdown or text outside the JSON object.
`;

export const generateTasksWithAI = async (context) => {
  const messages = [
    {
      role: "system",
      content: systemPrompt,
    },
    {
      role: "user",
      content: JSON.stringify(context),
    },
  ];

  const response = await generateChatCompletion(messages, {
    temperature: 0.2,
    maxTokens: 4096,
    reasoningEffort: "none",

    responseFormat: {
      type: "json_object",
    },
  });

  return response.content;
};
