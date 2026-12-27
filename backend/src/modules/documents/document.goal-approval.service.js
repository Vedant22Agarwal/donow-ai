import mongoose from "mongoose";
import Goal from "../goals/goal.model.js";
import Document from "./document.model.js";

const ALLOWED_CATEGORIES = [
  "career",
  "education",
  "personal",
  "health",
  "finance",
  "other",
];

const ALLOWED_PRIORITIES = ["low", "medium", "high"];

export const approveDocumentGoal = async ({
  userId,
  documentId,
  goalData,
}) => {
  if (!mongoose.Types.ObjectId.isValid(documentId)) {
    throw new Error("Invalid document ID.");
  }

  const title = goalData?.title?.trim();
  const description = goalData?.description?.trim() || "";
  const category = goalData?.category;
  const priority = goalData?.priority;
  const deadline = goalData?.deadline ?? null;

  if (!title || title.length > 150) {
    throw new Error("Goal title is required and must be at most 150 characters.");
  }

  if (description.length > 1000) {
    throw new Error("Goal description cannot exceed 1000 characters.");
  }

  if (!ALLOWED_CATEGORIES.includes(category)) {
    throw new Error("Invalid goal category.");
  }

  if (!ALLOWED_PRIORITIES.includes(priority)) {
    throw new Error("Invalid goal priority.");
  }

  let parsedDeadline = null;

  if (deadline !== null) {
    if (typeof deadline !== "string" || Number.isNaN(Date.parse(deadline))) {
      throw new Error("Invalid goal deadline.");
    }

    parsedDeadline = new Date(deadline);
  }

  const session = await mongoose.startSession();

  try {
    let createdGoal;

    await session.withTransaction(async () => {
      const document = await Document.findOne({
        _id: documentId,
        user: userId,
      }).session(session);

      if (!document) {
        throw new Error("Document not found.");
      }

      if (!document.extractedData) {
        throw new Error("Extract document information before creating a goal.");
      }

      if (document.goal) {
        throw new Error("A goal has already been created from this document.");
      }

      const [goal] = await Goal.create(
        [
          {
            user: userId,
            title,
            description,
            category,
            priority,
            deadline: parsedDeadline,
          },
        ],
        { session }
      );

      document.goal = goal._id;
      await document.save({ session });

      createdGoal = goal;
    });

    return createdGoal;
  } finally {
    await session.endSession();
  }
};