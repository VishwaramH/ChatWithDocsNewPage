"use client";

import { useRef, useState } from "react";
import type { DocumentInfo } from "@/lib/types";
import { deleteDocument, uploadDocument } from "@/lib/api";
import ConfirmDialog from "./ConfirmDialog";

interface DocumentPanelProps {
  documents: DocumentInfo[];
  onDocumentsChange: () => void;
}

export default function DocumentPanel({ documents, onDocumentsChange }: DocumentPanelProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<DocumentInfo | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadDocument(file);
      }
      onDocumentsChange();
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setPendingDelete(null);
    }
  }

  return (
    <div className="flex flex-shrink-0 flex-col border-b border-slate-200/80">
      <div className="p-4 pb-3">
        <label
          htmlFor="file-upload"
          className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-4 py-5 text-center text-sm transition-colors ${
            uploading
              ? "border-brand-300 bg-brand-50 text-brand-600"
              : "border-slate-200 text-slate-500 hover:border-brand-400 hover:bg-brand-50/40 hover:text-brand-600"
          }`}
        >
          <span className="font-medium">{uploading ? "Uploading…" : "Click to upload"}</span>
          <span className="text-xs text-slate-400">PDF, TXT, or MD</span>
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
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Documents ({documents.length})
        </h2>
        {documents.length === 0 ? (
          <p className="text-sm text-slate-400">No documents yet. Upload one to get started.</p>
        ) : (
          <ul className="space-y-1.5">
            {documents.map((doc) => (
              <li
                key={doc.id}
                className="group flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 transition-colors hover:bg-slate-100"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-800" title={doc.filename}>
                    {doc.filename}
                  </p>
                  <p className="text-xs text-slate-400">{doc.num_chunks} chunks</p>
                </div>
                <button
                  onClick={() => setPendingDelete(doc)}
                  aria-label={`Delete ${doc.filename}`}
                  className="rounded p-1 text-slate-300 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                >
                  &times;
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
    </div>
  );
}
