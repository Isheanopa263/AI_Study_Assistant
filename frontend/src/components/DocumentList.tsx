/**
 * src/components/DocumentList.tsx
 * ============================================================================
 * Document Vault Table & Vector Ingestion Management Component.
 * Displays file metadata, live status pills, reindex triggers, and deletion.
 * ============================================================================
 */

import React, { useState } from "react";
import { DocumentItem, DocumentStatus } from "../types/api";
import { documentsApi } from "../api/services";
import {
  FileText,
  Layers,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  FileCode,
} from "lucide-react";

interface DocumentListProps {
  documents: DocumentItem[];
  onInspectChunks: (documentId: string) => void;
  onRefresh: () => void;
}

export const DocumentList: React.FC<DocumentListProps> = ({
  documents,
  onInspectChunks,
  onRefresh,
}) => {
  const [reindexingId, setReindexingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const handleReindex = async (documentId: string) => {
    try {
      setReindexingId(documentId);
      await documentsApi.reindex(documentId);
      onRefresh();
    } catch (err) {
      console.error("Failed to trigger re-indexing:", err);
    } finally {
      setReindexingId(null);
    }
  };

  const handleDelete = async (documentId: string, filename: string) => {
    if (
      !window.confirm(
        `Are you sure you want to remove "${filename}" from your Document Vault?`,
      )
    ) {
      return;
    }

    try {
      setDeletingId(documentId);
      await documentsApi.delete(documentId);
      onRefresh();
    } catch (err) {
      console.error("Failed to delete document:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const renderStatusBadge = (status: DocumentStatus) => {
    switch (status) {
      case "indexed":
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-[#B7D82D]/15 border border-[#B7D82D]/40 text-[#073B25] dark:text-[#B7D82D] text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#B7D82D]" />
            <span>Indexed</span>
          </span>
        );
      case "processing":
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-[#D6A928]/15 border border-[#D6A928]/40 text-[#073B25] dark:text-[#D6A928] text-xs font-semibold">
            <Loader2 className="w-3.5 h-3.5 text-[#D6A928] animate-spin" />
            <span>Embedding...</span>
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-[#777C76] text-xs font-semibold">
            <Clock className="w-3.5 h-3.5 text-[#D6A928]" />
            <span>Queued</span>
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-red-600/10 border border-red-600 text-red-600 text-xs font-semibold">
            <AlertCircle className="w-3.5 h-3.5 text-red-600" />
            <span>Failed</span>
          </span>
        );
    }
  };

  if (documents.length === 0) {
    return (
      <div className="p-12 text-center bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl">
        <div className="w-12 h-12 rounded-2xl bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#D6A928]/30 text-[#D6A928] flex items-center justify-center mx-auto mb-3">
          <FileText className="w-6 h-6" />
        </div>
        <h4 className="text-[16px] font-bold text-[#073B25] dark:text-white">
          Your Study Vault is Empty
        </h4>
        <p className="text-[13px] text-[#777C76] dark:text-[#F1EBD9]/70 mt-1 max-w-sm mx-auto">
          Upload textbooks, lecture slides, or markdown notes above to empower
          the Socratic AI with RAG vector citations.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="bg-[#FAF7ED] dark:bg-[#052D1B] text-[#777C76] dark:text-[#F1EBD9]/70 uppercase text-[11px] tracking-wider border-b border-[#DEDCCF] dark:border-[#777C76]/20">
            <tr>
              <th className="py-3 px-4 sm:px-6">Document Name</th>
              <th className="py-3 px-4">Size</th>
              <th className="py-3 px-4">Chunks</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DEDCCF] dark:divide-[#777C76]/20">
            {documents.map((doc) => {
              const isReindexing = reindexingId === doc.id;
              const isDeleting = deletingId === doc.id;

              return (
                <tr
                  key={doc.id}
                  className="hover:bg-[#FAF7ED] dark:hover:bg-[#052D1B]/50 transition-colors"
                >
                  {/* File Name & Format Icon */}
                  <td className="py-3.5 px-4 sm:px-6 font-medium text-[#252A26] dark:text-white">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 rounded-lg bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#D6A928]/40 flex items-center justify-center text-[#D6A928] flex-shrink-0">
                        {doc.file_type === "md" ? (
                          <FileCode className="w-4 h-4 text-[#B7D82D]" />
                        ) : (
                          <FileText className="w-4 h-4 text-[#D6A928]" />
                        )}
                      </div>
                      <div className="truncate max-w-[200px] sm:max-w-xs">
                        <p className="truncate font-semibold">{doc.filename}</p>
                        <p className="text-[11px] text-[#777C76] dark:text-[#F1EBD9]/60 uppercase">
                          {doc.file_type} File
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Size */}
                  <td className="py-3.5 px-4 text-[#777C76] dark:text-[#F1EBD9]/80 font-mono text-xs">
                    {formatBytes(doc.file_size_bytes)}
                  </td>

                  {/* Chunks */}
                  <td className="py-3.5 px-4 text-[#252A26] dark:text-white font-semibold">
                    {doc.total_chunks || 0}
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5 px-4">
                    {renderStatusBadge(doc.status)}
                  </td>

                  {/* Action Controls */}
                  <td className="py-3.5 px-4 text-right">
                    <div className="flex items-center justify-end space-x-1.5">
                      {/* Inspect Chunks Button */}
                      <button
                        type="button"
                        onClick={() => onInspectChunks(doc.id)}
                        title="Inspect Vector Chunks"
                        aria-label={`Inspect chunks for ${doc.filename}`}
                        className="p-1.5 rounded-lg text-[#073B25] dark:text-[#B7D82D] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B] transition-colors"
                      >
                        <Layers className="w-4 h-4" />
                      </button>

                      {/* Reindex Button */}
                      <button
                        type="button"
                        onClick={() => handleReindex(doc.id)}
                        disabled={isReindexing || doc.status === "processing"}
                        title="Reindex Document Vectors"
                        aria-label={`Reindex ${doc.filename}`}
                        className="p-1.5 rounded-lg text-[#D6A928] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B] transition-colors disabled:opacity-40"
                      >
                        {isReindexing ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RotateCcw className="w-4 h-4" />
                        )}
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id, doc.filename)}
                        disabled={isDeleting}
                        title="Delete Document"
                        aria-label={`Delete ${doc.filename}`}
                        className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors disabled:opacity-40"
                      >
                        {isDeleting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default DocumentList;
