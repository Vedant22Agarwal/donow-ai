import Document from "./document.model.js";
import mongoose from "mongoose";

import {
  submitDocumentForParsing,
  getDocumentJobStatus,
  getParsedDocument,
} from "./document.service.js";

import { generateGoalProposal,} from "./document.goal-proposal.service.js";
import { extractDocumentInformation } from "./document.extraction.service.js";
import { approveDocumentGoal,} from "./document.goal-approval.service.js";

// Upload document
export const uploadDocument = async (req, res) => {
  try {
    const { language = "en-IN" } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please upload a valid document.",
      });
    }

    const result = await submitDocumentForParsing({
      file: req.file,
      language,
    });

    const document = await Document.create({
      user: req.user._id,
      jobId: result.jobId,
      filename: result.filename,
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
      language,
      status: result.status || "submitted",
    });

    return res.status(202).json({
      success: true,
      message: "Document submitted for processing.",
      data: {
        documentId: document._id,
        jobId: document.jobId,
        filename: document.filename,
        mimeType: document.mimeType,
        fileSize: document.fileSize,
        status: document.status,
      },
    });
  } catch (error) {
    console.error("Document upload controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit document for processing.",
    });
  }
};

// Check document status
export const getDocumentStatus = async (req, res) => {
  try {
    const document = await Document.findOne({
      jobId: req.params.jobId,
      user: req.user._id,
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    const result = await getDocumentJobStatus(document.jobId);

    document.status = result.status || document.status;

    await document.save();

    return res.status(200).json({
      success: true,
      message: "Document status retrieved successfully.",
      data: {
        documentId: document._id,
        jobId: document.jobId,
        filename: document.filename,
        status: document.status,
        completed: result.completed,
      },
    });
  } catch (error) {
    console.error("Document status controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve document status.",
    });
  }
};

// Retrieve parsed document
export const getDocumentResult = async (req, res) => {
  try {
    const document = await Document.findOne({
      jobId: req.params.jobId,
      user: req.user._id,
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    if (document.parsedContent) {
      return res.status(200).json({
        success: true,
        message: "Document retrieved successfully.",
        data: {
          documentId: document._id,
          filename: document.filename,
          content: document.parsedContent,
        },
      });
    }

    const result = await getParsedDocument(document.jobId);

    document.parsedContent = result;
    document.status = result.status || "completed";
    document.processedAt = new Date();

    await document.save();

    return res.status(200).json({
      success: true,
      message: "Document parsed successfully.",
      data: {
        documentId: document._id,
        filename: document.filename,
        content: result,
      },
    });
  } catch (error) {
    console.error("Document result controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve parsed document.",
    });
  }
};

// Extract structured information from document
export const extractDocument = async (req, res) => {
  try {
    const { jobId } = req.params;

    const document = await Document.findOne({
      jobId,
      user: req.user._id,
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    // Allow extraction to be regenerated using ?refresh=true
    const refresh = req.query.refresh === "true";

    // Return cached extraction unless refresh is requested
    if (document.extractedData && !refresh) {
      return res.status(200).json({
        success: true,
        message: "Document information retrieved successfully.",
        data: document.extractedData,
        cached: true,
      });
    }

    if (document.status !== "completed" || !document.parsedContent) {
      return res.status(400).json({
        success: false,
        message: "Document parsing must be completed before extraction.",
      });
    }

    // Remove image descriptions while preserving actual document text
    const content = document.parsedContent.documents
      ?.flatMap(
        (doc) =>
          doc.pages?.flatMap(
            (page) =>
              page.blocks
                ?.filter((block) => block.layout_tag !== "image")
                .map((block) => block.text || "") || [],
          ) || [],
      )
      .filter(Boolean)
      .join("\n");

    if (!content?.trim()) {
      return res.status(400).json({
        success: false,
        message: "No readable content found in the document.",
      });
    }

    const extractedData = await extractDocumentInformation({
      content,
      language: "English",
    });

    // Persist fresh extraction
    document.extractedData = extractedData;
    document.extractedAt = new Date();

    await document.save();

    return res.status(200).json({
      success: true,
      message: refresh
        ? "Document information re-extracted successfully."
        : "Document information extracted and saved successfully.",
      data: extractedData,
      cached: false,
    });
  } catch (error) {
    console.error("Document extraction controller error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to extract document information.",
    });
  }
};

// Get all documents belonging to the logged-in user
export const getDocuments = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10),
    );

    const skip = (page - 1) * limit;

    const [documents, totalDocuments] = await Promise.all([
      Document.find({ user: req.user._id })
        .select(
          "filename mimeType fileSize language status jobId extractedAt createdAt updatedAt",
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Document.countDocuments({ user: req.user._id }),
    ]);

    return res.status(200).json({
      success: true,
      message: "Documents retrieved successfully.",
      data: documents.map((document) => ({
        documentId: document._id,
        jobId: document.jobId,
        filename: document.filename,
        mimeType: document.mimeType,
        fileSize: document.fileSize,
        language: document.language,
        status: document.status,
        isExtracted: Boolean(document.extractedAt),
        extractedAt: document.extractedAt,
        createdAt: document.createdAt,
        updatedAt: document.updatedAt,
      })),
      pagination: {
        totalDocuments,
        currentPage: page,
        totalPages: Math.ceil(totalDocuments / limit),
        limit,
      },
    });
  } catch (error) {
    console.error("Document listing controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve documents.",
    });
  }
};

// Get a specific document by ID
export const getDocumentById = async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID.",
      });
    }

    const document = await Document.findOne({
      _id: documentId,
      user: req.user._id,
    }).lean();

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Document retrieved successfully.",
      data: {
        documentId: document._id,
        jobId: document.jobId,
        filename: document.filename,
        mimeType: document.mimeType,
        fileSize: document.fileSize,
        language: document.language,
        status: document.status,
        parsedContent: document.parsedContent,
        extractedData: document.extractedData,
        processedAt: document.processedAt,
        extractedAt: document.extractedAt,
        createdAt: document.createdAt,
        updatedAt: document.updatedAt,
      },
    });
  } catch (error) {
    console.error("Get document by ID controller error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve document.",
    });
  }
};

// Delete a document
export const deleteDocument = async (req, res) => {
  try {
    const { documentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID.",
      });
    }

    const document = await Document.findOneAndDelete({
      _id: documentId,
      user: req.user._id,
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Document deleted successfully.",
    });
  } catch (error) {
    console.error("Delete document error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete document.",
    });
  }
};

// Generate a goal proposal from an extracted document
export const createGoalProposal = async (req, res) => {
  try {
    const { documentId } = req.params;
    const { language = "English" } = req.body ?? {};

    if (!mongoose.Types.ObjectId.isValid(documentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document ID.",
      });
    }

    const document = await Document.findOne({
      _id: documentId,
      user: req.user._id,
    });

    if (!document) {
      return res.status(404).json({
        success: false,
        message: "Document not found.",
      });
    }

    if (!document.extractedData) {
      return res.status(400).json({
        success: false,
        message: "Extract document information before generating a goal.",
      });
    }

    const proposal = await generateGoalProposal({
      extractedData: document.extractedData,
      language,
    });

    return res.status(200).json({
      success: true,
      message: proposal.canCreateGoal
        ? "Goal proposal generated successfully."
        : "Document does not contain enough information for a goal.",
      data: {
        documentId: document._id,
        ...proposal,
      },
    });
  } catch (error) {
    console.error("Goal proposal controller error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Failed to generate goal proposal.",
    });
  }
};


// Create a goal after the user approves the proposal
export const approveDocumentGoalController = async (req, res) => {
  try {
    const { documentId } = req.params;
    const { goal } = req.body ?? {};

    if (!goal || typeof goal !== "object" || Array.isArray(goal)) {
      return res.status(400).json({
        success: false,
        message: "Approved goal details are required.",
      });
    }

    const createdGoal = await approveDocumentGoal({
      userId: req.user._id,
      documentId,
      goalData: goal,
    });

    return res.status(201).json({
      success: true,
      message: "Goal created successfully from the document.",
      data: createdGoal,
    });
  } catch (error) {
    console.error("Document goal approval error:", error);

    const statusCode =
      error.message === "Document not found."
        ? 404
        : error.message === "A goal has already been created from this document."
          ? 409
          : error.message.includes("Invalid") ||
              error.message.includes("required") ||
              error.message.includes("exceed") ||
              error.message.includes("Extract document")
            ? 400
            : 500;

    return res.status(statusCode).json({
      success: false,
      message: error.message || "Failed to create goal.",
    });
  }
};