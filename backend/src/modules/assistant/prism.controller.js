import { evaluateWithPrism } from "./prism.service.js";

export const evaluateDecisionController = async (req, res) => {
  try {
    const { state, questions } = req.body;

    if (state === undefined || state === null) {
      return res.status(400).json({
        success: false,
        message: "Decision state is required.",
      });
    }

    if (
      !questions ||
      typeof questions !== "object" ||
      Array.isArray(questions) ||
      Object.keys(questions).length === 0
    ) {
      return res.status(400).json({
        success: false,
        message: "At least one decision question is required.",
      });
    }

    const result = await evaluateWithPrism({
      state,
      questions,
    });

    return res.status(200).json({
      success: true,
      message: "Decision evaluation completed successfully.",
      data: result,
    });
  } catch (error) {
    console.error("Prism evaluation error:", error.message);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Unable to evaluate decision.",
      code: error.code || null,
      requestId: error.requestId || null,
    });
  }
};