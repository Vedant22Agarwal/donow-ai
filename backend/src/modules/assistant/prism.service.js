
const SARVAM_PRISM_URL = "https://api.sarvam.ai/v2/systemone";

const PRISM_MODEL =
  process.env.SARVAM_PRISM_MODEL || "sarvam-prism";

const PRISM_TIMEOUT =
  Number(process.env.SARVAM_PRISM_TIMEOUT) || 55000;

export const evaluateWithPrism = async ({ state, questions }) => {
  if (state === undefined || state === null) {
    throw new Error("Decision state is required.");
  }

  if (
    !questions ||
    typeof questions !== "object" ||
    Array.isArray(questions) ||
    Object.keys(questions).length === 0
  ) {
    throw new Error("At least one decision question is required.");
  }

  if (!process.env.SARVAM_API_KEY) {
    throw new Error("SARVAM_API_KEY is not configured.");
  }

  const payload = {
    model: PRISM_MODEL,
    state,
    questions,
  };

  let response;

  try {
    response = await fetch(SARVAM_PRISM_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-subscription-key": process.env.SARVAM_API_KEY,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(PRISM_TIMEOUT),
    });
  } catch (error) {
    if (
      error.name === "TimeoutError" ||
      error.name === "AbortError"
    ) {
      throw new Error("Sarvam Prism request timed out.");
    }

    throw new Error(`Unable to connect to Sarvam Prism: ${error.message}`);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(
      data.message ||
        data.error?.message ||
        `Sarvam Prism failed with status ${response.status}.`
    );

    error.statusCode = response.status;
    error.code = data.code || null;
    error.requestId = data.request_id || null;

    throw error;
  }

  if (!data.answers) {
    throw new Error("Sarvam Prism returned an invalid decision response.");
  }

  return {
    model: data.model || PRISM_MODEL,
    answers: data.answers,
    usage: data.usage || null,
    requestId: data.request_id || null,
  };
};
