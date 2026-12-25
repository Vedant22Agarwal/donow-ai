
import "dotenv/config";

import { generateChatCompletion } from "../config/sarvam.client.js";

const testSarvam = async () => {
  try {
    console.log("Testing Sarvam AI connection...");

    const result = await generateChatCompletion(
      [
        {
          role: "system",
          content:
            "You are DoNow AI, an intelligent productivity assistant.",
        },
        {
          role: "user",
          content:
            "Create three actionable tasks for someone preparing for software engineering placements. Keep the answer concise.",
        },
      ],
      {
        temperature: 0.3,
        maxTokens: 500,
      }
    );

    console.log("\nSarvam API connected successfully!");
    console.log("\nModel:", result.model);
    console.log("\nAI Response:\n", result.content);
    console.log("\nToken Usage:", result.usage);
  } catch (error) {
    console.error("\nSarvam API test failed:");
    console.error(error.message);
    process.exitCode = 1;
  }
};

testSarvam();
