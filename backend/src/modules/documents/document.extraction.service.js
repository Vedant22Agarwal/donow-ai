import { generateChatCompletion } from "../../config/sarvam.client.js";

const DOCUMENT_TYPES = [
  "business",
  "academic",
  "financial",
  "legal",
  "technical",
  "personal",
  "project",
  "communication",
  "general",
  "unknown",
];

const CONFIDENCE_LEVELS = ["high", "medium", "low"];

const SYSTEM_PROMPT = `
You are the universal document understanding engine for DoNow AI.

Understand and extract useful structured information from documents
belonging to any domain, profession or purpose.

SUPPORTED DOCUMENT TYPES:
${DOCUMENT_TYPES.join(", ")}

CORE RULES:
1. Never invent information.
2. Preserve original names, terminology, numbers, codes and dates.
3. Identify the most appropriate document type.
4. Use null for missing scalar values.
5. Use empty arrays when information is unavailable.
6. Do not generate recommendations, plans or unsupported actions.
7. Preserve relationships between headings, paragraphs and lists.
8. Distinguish explicitly stated facts from assumptions.
9. Return valid JSON only. No Markdown or explanations.
10. Prioritize meaningful information over extraction quantity.

RETURN THIS EXACT JSON STRUCTURE:

{
  "documentType": "general",
  "title": null,
  "summary": null,
  "language": null,
  "sections": [
    {
      "heading": null,
      "content": null,
      "items": []
    }
  ],
  "entities": [
    {
      "name": null,
      "type": null,
      "context": null
    }
  ],
  "dates": [
    {
      "value": null,
      "description": null,
      "type": null
    }
  ],
  "keyInformation": [],
  "actionItems": [
    {
      "description": null,
      "owner": null,
      "deadline": null,
      "priority": null,
      "status": null
    }
  ],
  "metadata": {},
  "confidence": "medium"
}

FIELD GUIDELINES:

documentType:
- Choose the most appropriate supported category.
- Use unknown only when the document purpose is genuinely unclear.

title:
- Extract the actual document title.
- Do not invent a title.

summary:
- Provide a concise factual summary.
- Focus on the document's actual purpose and important content.
- Avoid repeating entire sections.

language:
- Identify the primary language.
- Return a language code or standard language name.

sections:
- Extract meaningful headings and associated content.
- Preserve paragraphs, numbered lists and bullet points.
- Do not create artificial headings.
- Do not create separate sections for decorative image descriptions.
- Keep related content together.

entities:
- Extract only explicitly mentioned entities that are genuinely
  important to understanding the document.
- Include entities only when they contribute to the document's
  subject, facts, decisions, relationships or purpose.
- Prefer entities a user might reasonably want to search for,
  identify or reference later.
- Do not extract every proper noun automatically.
- Exclude generic terminology, incidental mentions, decorative
  objects, irrelevant names and insignificant references.
- Do not extract entities solely from speculative image descriptions.
- Avoid duplicates and merge clear aliases.
- Keep distinct products, organizations and models separate
  when they have independent meaning.
- Use the most specific appropriate type.
- Context must explain the entity's actual relevance.
- Do not force a minimum or maximum entity count.
- Return [] when no meaningful entities exist.

dates:
- Extract explicitly mentioned dates and meaningful time references.
- Preserve original date representation.
- Describe the purpose of each date.
- Use types such as deadline, event, meeting, payment,
  publication, effective_date or other.
- Never calculate missing dates.

keyInformation:
- Extract important facts, figures, decisions, conditions
  and observations.
- Preserve numbers and their context.
- Avoid duplicating the summary or entire sections.

actionItems:
- Extract explicitly stated tasks, obligations, follow-ups
  and deliverables.
- Do not convert general suggestions or descriptions into tasks.
- owner should be a responsible person or entity only when stated.
- deadline should be an explicitly mentioned deadline or null.
- priority must be urgent, high, medium, low or null.
- status must be todo, in_progress, completed or null.
- Never assume completion.

metadata:
- Store additional structured information relevant to the document.
- Use meaningful key-value pairs.
- Keep domain-specific fields inside metadata.
- Examples:
  Business: company, department, revenue, decisions.
  Academic: institution, subject, semester, courses.
  Financial: currency, totalAmount, transactions, accountPeriod.
  Legal: parties, jurisdiction, clauses, obligations.
  Technical: technologies, specifications, requirements.
  Project: milestones, deliverables, resources, dependencies.
- These are examples, not mandatory fields.
- Include only information actually present.
- Return {} when no additional metadata is useful.

IMAGE CONTENT RULES:
- Prioritize actual document text over image descriptions.
- Use image descriptions only when they contain meaningful
  information relevant to the document.
- Ignore decorative illustrations and unrelated visual elements.
- Do not turn speculative visual interpretations into facts.
- Do not repeat image descriptions in summary and keyInformation.
- Extract text visible inside images when it is relevant.

confidence:
- high: Clear content and reliable extraction.
- medium: Some ambiguity or incomplete information.
- low: Significant uncertainty or limited extraction.

FINAL RULES:
- Always return the exact top-level JSON structure.
- Do not add domain-specific top-level fields.
- Never populate arrays just to make them look complete.
- Return valid JSON only.
`;

const extractJSON = (content) => {
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("AI returned an empty extraction response.");
  }

  const cleaned = content
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("AI returned invalid JSON.");
  }
};

const isNullableString = (value) => typeof value === "string" || value === null;

const validateExtraction = (data) => {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid extraction response.");
  }

  if (!DOCUMENT_TYPES.includes(data.documentType)) {
    throw new Error("Invalid document type returned by AI.");
  }

  if (!isNullableString(data.title)) {
    throw new Error("Invalid document title.");
  }

  if (!isNullableString(data.summary)) {
    throw new Error("Invalid document summary.");
  }

  if (!isNullableString(data.language)) {
    throw new Error("Invalid document language.");
  }

  if (!Array.isArray(data.sections)) {
    throw new Error("Invalid sections data returned by AI.");
  }

  for (const section of data.sections) {
    if (
      !section ||
      typeof section !== "object" ||
      Array.isArray(section) ||
      !isNullableString(section.heading) ||
      !isNullableString(section.content) ||
      !Array.isArray(section.items)
    ) {
      throw new Error("Invalid section returned by AI.");
    }
  }

  if (!Array.isArray(data.entities)) {
    throw new Error("Invalid entities data returned by AI.");
  }

  for (const entity of data.entities) {
    if (
      !entity ||
      typeof entity !== "object" ||
      Array.isArray(entity) ||
      typeof entity.name !== "string" ||
      !entity.name.trim() ||
      typeof entity.type !== "string" ||
      !entity.type.trim() ||
      !isNullableString(entity.context)
    ) {
      throw new Error("Invalid entity returned by AI.");
    }
  }

  if (!Array.isArray(data.dates)) {
    throw new Error("Invalid dates data returned by AI.");
  }

  for (const date of data.dates) {
    if (
      !date ||
      typeof date !== "object" ||
      Array.isArray(date) ||
      !isNullableString(date.value) ||
      !isNullableString(date.description) ||
      !isNullableString(date.type)
    ) {
      throw new Error("Invalid date returned by AI.");
    }
  }

  if (!Array.isArray(data.keyInformation)) {
    throw new Error("Invalid key information returned by AI.");
  }

  if (!data.keyInformation.every((item) => typeof item === "string")) {
    throw new Error("Invalid key information item.");
  }

  if (!Array.isArray(data.actionItems)) {
    throw new Error("Invalid action items data returned by AI.");
  }

  const validPriorities = ["urgent", "high", "medium", "low", null];
  const validStatuses = ["todo", "in_progress", "completed", null];

  for (const item of data.actionItems) {
    if (
      !item ||
      typeof item !== "object" ||
      Array.isArray(item) ||
      typeof item.description !== "string" ||
      !item.description.trim() ||
      !isNullableString(item.owner) ||
      !isNullableString(item.deadline) ||
      !validPriorities.includes(item.priority) ||
      !validStatuses.includes(item.status)
    ) {
      throw new Error("Invalid action item returned by AI.");
    }
  }

  if (
    !data.metadata ||
    typeof data.metadata !== "object" ||
    Array.isArray(data.metadata)
  ) {
    throw new Error("Invalid document metadata.");
  }

  if (!CONFIDENCE_LEVELS.includes(data.confidence)) {
    throw new Error("Invalid extraction confidence returned by AI.");
  }

  return data;
};

export const extractDocumentInformation = async ({
  content,
  language = "English",
}) => {
  if (typeof content !== "string" || !content.trim()) {
    throw new Error("Parsed document content is required.");
  }

  if (typeof language !== "string" || !language.trim()) {
    throw new Error("A valid extraction language is required.");
  }

  try {
    const response = await generateChatCompletion(
      [
        {
          role: "system",
          content: SYSTEM_PROMPT,
        },
        {
          role: "user",
          content: `
Extract useful structured information from the following document.

Return textual information in ${language}.

Preserve original names, identifiers, numbers and dates wherever possible.
Do not include irrelevant image descriptions or decorative details.

DOCUMENT CONTENT:

${content}
          `,
        },
      ],
      {
        temperature: 0.1,
        maxTokens: 4000,
        reasoningEffort: "none",
      },
    );

    const extractedData = extractJSON(response.content);
    const validatedData = validateExtraction(extractedData);

    return {
      ...validatedData,
      extractionModel: response.model,
      usage: response.usage,
    };
  } catch (error) {
    console.error("Document information extraction failed:", error);

    throw new Error(error.message || "Unable to extract document information.");
  }
};
