import { useRef, useState } from "react";
import {
  Upload,
  FileText,
  Image as ImageIcon,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = ["application/pdf", "image/png", "image/jpeg"];

function DocumentUploader({ onUpload }) {
  const inputRef = useRef(null);

  const [file, setFile] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const validateFile = (selectedFile) => {
    if (!selectedFile) return false;

    if (!ALLOWED_TYPES.includes(selectedFile.type)) {
      setError("Only PDF, PNG, JPG and JPEG files are allowed.");
      return false;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError("File size must not exceed 10 MB.");
      return false;
    }

    setError("");
    setFile(selectedFile);
    return true;
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    if (selectedFile) {
      validateFile(selectedFile);
    }

    event.target.value = "";
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);

    const droppedFile = event.dataTransfer.files?.[0];

    if (droppedFile) {
      validateFile(droppedFile);
    }
  };

  const removeFile = () => {
    setFile(null);
    setError("");
  };

  const handleUpload = async () => {
    if (!file || uploading) return;

    try {
      setUploading(true);
      setError("");

      await onUpload(file);

      setFile(null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Unable to upload document.",
      );
    } finally {
      setUploading(false);
    }
  };

  const formatSize = (bytes) => {
    return bytes < 1024 * 1024
      ? `${(bytes / 1024).toFixed(1)} KB`
      : `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <section className="space-y-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7">
      <div>
        <h2 className="text-lg font-semibold text-[var(--text-primary)]">
          Upload a document
        </h2>

        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Upload a document and let DoNow AI extract useful information.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
        onChange={handleFileChange}
        className="hidden"
      />

      {!file ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`flex min-h-56 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
            dragging
              ? "border-violet-500 bg-violet-500/10"
              : "border-[var(--border)] bg-[var(--surface-secondary)] hover:border-violet-500/60"
          }`}
        >
          <div className="mb-4 rounded-2xl bg-violet-500/10 p-4">
            <Upload size={28} className="text-violet-500" />
          </div>

          <p className="font-semibold text-[var(--text-primary)]">
            Click to browse or drag and drop
          </p>

          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            PDF, PNG, JPG or JPEG
          </p>

          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Maximum file size: 10 MB
          </p>
        </button>
      ) : (
        <div className="flex flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 sm:flex-row sm:items-center">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-violet-500/10">
            {file.type === "application/pdf" ? (
              <FileText size={23} className="text-violet-500" />
            ) : (
              <ImageIcon size={23} className="text-violet-500" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
              {file.name}
            </p>

            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {formatSize(file.size)}
            </p>

            <p className="mt-1 flex items-center gap-1 text-xs text-green-500">
              <CheckCircle2 size={13} />
              Ready to upload
            </p>
          </div>

          <button
            type="button"
            onClick={removeFile}
            disabled={uploading}
            aria-label="Remove selected file"
            className="self-end rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50 sm:self-center"
          >
            <X size={19} />
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-500">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={handleUpload}
        disabled={!file || uploading}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        {uploading ? (
          <>
            <Loader2 size={17} className="animate-spin" />
            Uploading...
          </>
        ) : (
          <>
            <Upload size={17} />
            Upload document
          </>
        )}
      </button>
    </section>
  );
}

export default DocumentUploader;
