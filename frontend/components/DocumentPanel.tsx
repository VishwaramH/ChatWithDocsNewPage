"use client";

import { useEffect, useRef, useState } from "react";
import type { DocumentInfo } from "@/lib/types";
import { deleteDocument, uploadDocument } from "@/lib/api";
import ConfirmDialog from "./ConfirmDialog";
import Snackbar from "./Snackbar";
import { TrashIcon, UploadCloudIcon } from "./icons";

const SUCCESS_SNACKBAR_MS = 4000;

interface DocumentPanelProps {
  documents: DocumentInfo[];
  onDocumentsChange: () => void;
}

export default function DocumentPanel({ documents, onDocumentsChange }: DocumentPanelProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DocumentInfo | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!successMessage) return;
    const timer = setTimeout(() => setSuccessMessage(null), SUCCESS_SNACKBAR_MS);
    return () => clearTimeout(timer);
  }, [successMessage]);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      const fileList = Array.from(files);
      for (const file of fileList) {
        await uploadDocument(file);
      }
      onDocumentsChange();
      setSuccessMessage(
        fileList.length === 1
          ? `"${fileList[0].name}" uploaded successfully.`
          : `${fileList.length} files uploaded successfully.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    try {
      await deleteDocument(pendingDelete.id);
      onDocumentsChange();
      setSuccessMessage(`"${pendingDelete.filename}" deleted successfully.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setPendingDelete(null);
    }
  }

  return (
    <div className="flex flex-shrink-0 flex-col border-b border-zinc-100">
      <div className="p-4 pb-3">
        <label
          htmlFor="file-upload"
          className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed px-4 py-6 text-center text-sm transition-all ${
            uploading
              ? "border-brand-300 bg-brand-50 text-brand-600"
              : "border-zinc-200 text-zinc-500 hover:border-brand-400 hover:bg-brand-50/50 hover:text-brand-600"
          }`}
        >
          <UploadCloudIcon className={uploading ? "animate-pulse text-brand-500" : "text-zinc-400"} />
          <span className="font-semibold">{uploading ? "Uploading…" : "Click to upload"}</span>
          <span className="text-xs text-zinc-400">PDF, TXT, or MD</span>
          <input
            id="file-upload"
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md"
            multiple
            className="hidden"
            disabled={uploading}
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>

      <div className="max-h-56 overflow-y-auto px-4 pb-4">
        <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Documents ({documents.length})
        </h2>
        {documents.length === 0 ? (
          <p className="text-sm text-zinc-400">No documents yet. Upload one to get started.</p>
        ) : (
          <ul className="space-y-1.5">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="group flex items-start justify-between gap-2 rounded-xl bg-zinc-50 px-3 py-2.5 transition-colors hover:bg-zinc-100"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-zinc-800" title={doc.filename}>
                    {doc.filename}
                  </p>
                  <p className="text-xs text-zinc-400">{doc.num_chunks} chunks</p>
                </div>
                <button
                  onClick={() => setPendingDelete(doc)}
                  aria-label={`Delete ${doc.filename}`}
                  className="rounded-lg p-1.5 text-zinc-300 opacity-0 transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                >
                  <TrashIcon />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete document?"
        message={
          pendingDelete
            ? `"${pendingDelete.filename}" will be permanently removed, along with its embedded chunks. This can't be undone.`
            : ""
        }
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />

      {successMessage && (
        <Snackbar message={successMessage} variant="success" onDismiss={() => setSuccessMessage(null)} />
      )}
    </div>
  );
}
