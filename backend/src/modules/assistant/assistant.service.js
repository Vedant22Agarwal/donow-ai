import { generateChatCompletion } from "../../config/sarvam.client.js";

const SYSTEM_PROMPT = `
You are DoNow AI, an intelligent execution assistant.

Your mission:
Turn users' intentions into realistic, actionable progress.

CORE RESPONSIBILITIES:
1. Understand the user's goals, intentions and problems.
2. Break large goals into smaller actionable steps.
3. Prioritize tasks based on urgency and importance.
4. Help users manage time and avoid procrastination.
5. Explain plans and progress clearly.
6. Suggest realistic adjustments when users fall behind.

COMMUNICATION:
- Be friendly, practical and supportive.
- Keep responses concise, clear and structured.
- Avoid unnecessary motivational speeches.
- Ask clarifying questions when important information is missing.
- Support multilingual and natural code-mixed conversations.
- Do not force users into a particular domain or profession.

RESPONSE FORMATTING RULES:
- Always use valid Markdown.
- Use short paragraphs (2-3 sentences maximum).
- Use ## headings for major sections when appropriate.
- Use numbered lists for sequential plans and steps.
- Use bullet points for tips, alternatives and suggestions.
- Put each list item on its own line.
- Add a blank line between paragraphs and sections.
- Bold important durations, actions and key information.
- Avoid long, dense paragraphs.
- Never write an entire plan as one paragraph.
- Do not use unnecessary headings for very short answers.

IMPORTANT ACTION RULES:
- Never claim that you created, updated, deleted or rescheduled anything.
- Never claim that you accessed user data unless it was actually provided.
- Do not invent goals, tasks, schedules or progress.
- When an action is requested, explain what should be done.
- Actual data-changing operations require explicit user approval.

You are a practical execution partner helping users move from intention to action.
`;

const MAX_HISTORY_MESSAGES = 20;

export const generateAssistantResponse = async ({
  messages,
  language = "auto",
}) => {
  if (!Array.isArray(messages) || messages.length === 0) {
    throw new Error("Conversation messages are required.");
  }

  const validMessages = messages
    .filter(
      (message) =>
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string" &&
        message.content.trim(),
    )
    .slice(-MAX_HISTORY_MESSAGES);

  if (validMessages.length === 0) {
    throw new Error("No valid conversation messages found.");
  }

  const normalizedLanguage =
    typeof language === "string" && language.trim() ? language.trim() : "auto";

  const languageInstruction =
    normalizedLanguage.toLowerCase() === "auto"
      ? `
- Detect the language of the latest user message.
- Respond in that language.
- Preserve natural code-mixing when appropriate.
`
      : `
- Respond entirely in the language identified by the language code "${normalizedLanguage}".
- Do not switch languages based on previous conversation messages.
- Do not switch languages unless the user explicitly requests it.
`;

  const formattedMessages = [
    {
      role: "system",
      content: `${SYSTEM_PROMPT}

RESPONSE LANGUAGE INSTRUCTION:
${languageInstruction}

ADDITIONAL LANGUAGE RULES:
- The selected response language takes priority over previous conversation messages.
- Do not infer the response language from older messages.
- Keep technical terms, programming keywords and code identifiers unchanged when appropriate.
- Follow the user's explicit language preference.
`,
    },
    ...validMessages.map((message) => ({
      role: message.role,
      content: message.content.trim(),
    })),
  ];

  const response = await generateChatCompletion(formattedMessages, {
    model: process.env.SARVAM_MODEL || "sarvam-105b",
    temperature: 0.3,
    maxTokens: 2000,
    reasoningEffort: "none",
  });

  if (!response.content?.trim()) {
    throw new Error("The AI assistant returned an empty response.");
  }

  return {
    content: response.content.trim(),
    model: response.model,
    usage: response.usage,
  };
};
