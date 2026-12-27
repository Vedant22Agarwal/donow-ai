import { useEffect, useRef, useState } from "react";
import {
  FileText,
  Sparkles,
  CheckCircle2,
  Clock,
  Loader2,
  AlertCircle,
} from "lucide-react";

import api from "../../services/api";
import DocumentUploader from "./DocumentUploader";
import DocumentExtraction from "./DocumentExtraction";
import GoalProposalForm from "./GoalProposalForm";

const POLLING_INTERVAL = 3000;

function Documents() {
  const [uploadedDocument, setUploadedDocument] = useState(null);
  const [parsedContent, setParsedContent] = useState(null);
  const [extractedData, setExtractedData] = useState(null);

  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [processingMessage, setProcessingMessage] = useState("");

  const pollingRef = useRef(false);

  const handleUpload = async (file) => {
    try {
      setUploading(true);
      setError("");
      setParsedContent(null);
      setExtractedData(null);
      setProcessingMessage("");

      const formData = new FormData();
      formData.append("document", file);
      formData.append("language", "en-IN");

      const response = await api.post("/documents/upload", formData, {
        headers: {
          "Content-Type": undefined,
        },
      });

      if (!response.data.success) {
        throw new Error(response.data.message || "Upload failed.");
      }

      setUploadedDocument(response.data.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to upload document.",
      );

      throw err;
    } finally {
      setUploading(false);
    }
  };

  // Poll document processing status.
  useEffect(() => {
    if (!uploadedDocument?.jobId) return;

    let cancelled = false;
    let timeoutId;

    const checkStatus = async () => {
      if (cancelled || pollingRef.current) return;

      pollingRef.current = true;

      try {
        const response = await api.get(
          `/documents/${uploadedDocument.jobId}/status`,
        );

        if (cancelled) return;

        const data = response.data.data;

        setUploadedDocument((previous) => ({
          ...previous,
          status: data.status,
        }));

        if (data.status === "completed") {
          setProcessingMessage("Document processing completed.");

          const resultResponse = await api.get(
            `/documents/${uploadedDocument.jobId}/result`,
          );

          if (cancelled) return;

          setParsedContent(resultResponse.data.data.content);
          setProcessing(false);
          return;
        }

        if (
          ["failed", "rejected", "partially_completed"].includes(data.status)
        ) {
          setError(`Document processing ended with status: ${data.status}`);
          setProcessing(false);
          return;
        }

        timeoutId = setTimeout(checkStatus, POLLING_INTERVAL);
      } catch (err) {
        if (cancelled) return;

        setError(
          err.response?.data?.message ||
            "Unable to check document processing status.",
        );

        setProcessing(false);
      } finally {
        pollingRef.current = false;
      }
    };

    setProcessing(true);
    setProcessingMessage("Waiting for Sarvam to process your document...");

    checkStatus();

    return () => {
      cancelled = true;
      clearTimeout(timeoutId);
      pollingRef.current = false;
    };
  }, [uploadedDocument?.jobId]);

  const handleExtracted = (data) => {
    setExtractedData(data);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-7 p-4 sm:p-6 lg:p-8">
      {/* Header */}
      <section>
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-violet-500/10 p-3">
            <FileText size={25} className="text-violet-500" />
          </div>

          <div>
            <p className="flex items-center gap-2 text-sm text-violet-500">
              <Sparkles size={14} />
              AI-powered document processing
            </p>

            <h1 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              Documents
            </h1>
          </div>
        </div>

        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
          Upload your documents, extract important information, and turn
          actionable objectives into achievable goals.
        </p>
      </section>

      {/* Upload */}
      <DocumentUploader onUpload={handleUpload} />

      {/* Error */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-500">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      {/* Document status */}
      {uploadedDocument && (
        <section className="space-y-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            {uploadedDocument.status === "completed" ? (
              <CheckCircle2 className="text-green-500" size={22} />
            ) : processing ? (
              <Loader2 className="animate-spin text-violet-500" size={22} />
            ) : (
              <Clock className="text-[var(--text-secondary)]" size={22} />
            )}

            <h2 className="break-all font-semibold text-[var(--text-primary)]">
              {uploadedDocument.filename}
            </h2>
          </div>

          <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full bg-violet-500/10 px-3 py-1 text-xs font-medium capitalize text-violet-500">
                {uploadedDocument.status}
              </span>

              {processing && (
                <span className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <Loader2 size={13} className="animate-spin" />
                  {processingMessage}
                </span>
              )}
            </div>

            <p className="mt-3 break-all text-xs text-[var(--text-muted)]">
              Document ID: {uploadedDocument.documentId}
            </p>

            <p className="mt-1 break-all text-xs text-[var(--text-muted)]">
              Job ID: {uploadedDocument.jobId}
            </p>
          </div>

          {parsedContent && (
            <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-green-500">
                <CheckCircle2 size={17} />
                Document parsed successfully
              </div>

              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                Your document is ready for information extraction.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Information extraction */}
      {uploadedDocument?.status === "completed" && parsedContent && (
        <DocumentExtraction
          jobId={uploadedDocument.jobId}
          onExtracted={handleExtracted}
        />
      )}

      {/* Goal proposal */}
      {extractedData && (
        <GoalProposalForm documentId={uploadedDocument.documentId} />
      )}
    </div>
  );
}

export default Documents;
