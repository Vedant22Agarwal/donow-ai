
const SARVAM_API_URL =
  "https://api.sarvam.ai/v2/chat/completions";

const SARVAM_MODEL =
  process.env.SARVAM_MODEL || "sarvam-105b";

export const generateChatCompletion = async (
  messages,
  options = {}
) => {
  const apiKey = process.env.SARVAM_API_KEY;

  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is not configured");
  }

  try {
    const requestBody = {
      model: SARVAM_MODEL,
      messages,
      temperature: options.temperature ?? 0.2,
      max_tokens: options.maxTokens ?? 4000,
      reasoning_effort: options.reasoningEffort ?? null,
      ...(options.responseFormat && {
        response_format: options.responseFormat,
      }),
    };

    const response = await fetch(SARVAM_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": apiKey,
      },
      body: JSON.stringify(requestBody),
      signal: AbortSignal.timeout(60000),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("Sarvam API error:", {
        status: response.status,
        details: data,
      });

      throw new Error(
        `Sarvam API request failed (${response.status})`
      );
    }

    const choice = data.choices?.[0];
    const message = choice?.message;
    const content = message?.content;

    console.log("Sarvam generation diagnostics:", {
      finishReason: choice?.finish_reason,
      usage: data.usage,
      hasContent: Boolean(content),
    });

    if (choice?.finish_reason === "length") {
      throw new Error(
        "Sarvam response was truncated because the token limit was reached"
      );
    }

    if (!content) {
      throw new Error("Sarvam returned an empty response");
    }

    return {
      content,
      model: data.model,
      usage: data.usage,
      finishReason: choice?.finish_reason,
    };
  } catch (error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new Error("Sarvam API request timed out");
    }

    throw error;
  }
};
