
import { generateChatCompletion } from "../../config/sarvam.client.js";

const taskSchema = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      minItems: 4,
      maxItems: 4,
      items: {
        type: "object",
        properties: {
          title: {
            type: "string",
          },
          description: {
            type: "string",
          },
          priority: {
            type: "string",
            enum: ["urgent", "high", "medium", "low"],
          },
          estimatedDuration: {
            type: "integer",
            minimum: 15,
            maximum: 180,
          },
        },
        required: [
          "title",
          "description",
          "priority",
          "estimatedDuration",
        ],
        additionalProperties: false,
      },
    },
  },
  required: ["tasks"],
  additionalProperties: false,
};

const systemPrompt = `
You are the Planner Agent of DoNow AI.

Your job is to convert the user's goal into exactly four practical,
actionable and achievable tasks.

TASK RULES:

1. Generate exactly 4 meaningful tasks.
2. Every task must have a specific title.
3. Every task must have a useful, concise description.
4. Priority must be urgent, high, medium, or low.
5. Duration must be an integer between 15 and 180 minutes.
6. Consider the user's deadline and available time.
7. Avoid vague or duplicate tasks.
8. Make tasks specific, measurable and achievable.
9. Ensure title and description have consistent quantities.
10. Every task must be achievable within its estimated duration.
11. Avoid unrealistic claims about completed work.
12. Each task must represent a meaningful milestone.
13. Avoid combining unrelated subjects into one task.
14. Distribute work sensibly across the available time.
15. Do not assume the user has unlimited daily availability.

LANGUAGE RULES:

1. Read the preferred language from the user context.
2. Generate task titles and descriptions in that language.
3. If language is English, use clear and natural English.
4. If language is Hindi, use natural Hindi.
5. If language is Hinglish, use natural conversational Hinglish.
6. Keep technical terms such as DSA, API, React and DBMS
   in their commonly recognized form.
7. Never translate technical terminology unnecessarily.

PLANNING RULES:

1. Understand the actual outcome the user wants.
2. Break the goal into logical milestones.
3. Prioritize prerequisites before dependent tasks.
4. Respect the deadline and available daily minutes.
5. Prefer realistic progress over an overly ambitious plan.
6. Do not invent user skills, resources or completed work.

Return only the JSON structure specified by the response schema.
`;

export const generateTasksWithAI = async (context) => {
  const language =
    context?.language ||
    context?.preferences?.language ||
    "English";

  const enrichedContext = {
    ...context,
    preferredLanguage: language,
  };

  const messages = [
    {
      role: "system",
      content: systemPrompt,
    },
    {
      role: "user",
      content: JSON.stringify(enrichedContext),
    },
  ];

  const response = await generateChatCompletion(messages, {
    model: "sarvam-105b",
    temperature: 0.2,
    maxTokens: 4096,
    reasoningEffort: "none",
    responseFormat: {
      type: "json_schema",
      json_schema: {
        name: "donow_planner_tasks",
        strict: true,
        schema: taskSchema,
      },
    },
  });

  return response.content;
};
