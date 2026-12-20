/**
 * src/pages/DocumentsPage.tsx
 * ============================================================================
 * Document Study Vault Dashboard Page.
 * Coordinates multi-format ingestion, smart vector polling, and chunk inspection.
 * ============================================================================
 */
import React, { useState, useEffect, useCallback } from "react";
import { DocumentItem } from "../types/api";
import { documentsApi } from "../api/services";
import { DocumentUploader } from "../components/DocumentUploader";
import { DocumentList } from "../components/DocumentList";
import { ChunkInspectorModal } from "../components/ChunkInspectorModal";
import {
  BookOpen,
  FolderOpen,
  Layers,
  Sparkles,
  Loader2,
  RotateCw,
} from "lucide-react";

export const DocumentsPage: React.FC = () => {
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [inspectingDocId, setInspectingDocId] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    try {
      const data = await documentsApi.list(0, 50);
      setDocuments(data.documents || []);
    } catch (err) {
      console.error("Failed to load documents:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  /**
   * Smart Polling Engine:
   * Polls every 3.5 seconds if any document is in 'pending' or 'processing' state.
   */
  useEffect(() => {
    const hasInFlightDocuments = documents.some(
      (doc) => doc.status === "pending" || doc.status === "processing",
    );
    if (!hasInFlightDocuments) return;

    const pollInterval = setInterval(() => {
      fetchDocuments();
    }, 3500);

    return () => clearInterval(pollInterval);
  }, [documents, fetchDocuments]);

  // Summary Metrics
  const totalChunks = documents.reduce(
    (acc, doc) => acc + (doc.total_chunks || doc.chunk_count || 0),
    0,
  );
  const totalIndexedDocs = documents.filter(
    (doc) => doc.status === "indexed",
  ).length;

  return (
    <div className="flex-1 w-full h-full overflow-y-auto">
      <div className="max-w-6xl w-full mx-auto p-4 sm:p-8 space-y-8 font-sans">
        {/* 1. Page Header & Live Summary Metric Badges */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#073B25] border border-[#D6A928]/40 flex items-center justify-center text-[#D6A928]">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-[#073B25] dark:text-white tracking-tight">
                  Document Study Vault
                </h1>
                <p className="text-xs text-[#777C76] dark:text-[#F1EBD9]/70">
                  Vectorized Ingestion Engine for Retrieval-Augmented Generation
                  (RAG)
                </p>
              </div>
            </div>
          </div>

          {/* Refresh Action */}
          <button
            type="button"
            onClick={() => {
              setIsLoading(true);
              fetchDocuments();
            }}
            disabled={isLoading}
            className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] text-xs font-semibold text-[#073B25] dark:text-[#FAF7ED] hover:bg-[#FAF7ED] dark:hover:bg-[#052D1B] transition-colors"
          >
            <RotateCw
              className={`w-3.5 h-3.5 text-[#D6A928] ${isLoading ? "animate-spin" : ""}`}
            />
            <span>Sync Vault</span>
          </button>
        </div>

        {/* 2. Metric Highlight Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-xl shadow-xs">
            <div className="flex items-center space-x-2 text-[#D6A928] mb-1">
              <BookOpen className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#777C76] dark:text-[#F1EBD9]/60">
                Total Ingested
              </span>
            </div>
            <p className="text-2xl font-bold text-[#073B25] dark:text-white">
              {documents.length} Files
            </p>
          </div>

          <div className="p-4 bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-xl shadow-xs">
            <div className="flex items-center space-x-2 text-[#B7D82D] mb-1">
              <Layers className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#777C76] dark:text-[#F1EBD9]/60">
                Vector Chunks
              </span>
            </div>
            <p className="text-2xl font-bold text-[#073B25] dark:text-white">
              {totalChunks} Embedded
            </p>
          </div>

          <div className="p-4 bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-xl shadow-xs">
            <div className="flex items-center space-x-2 text-[#D6A928] mb-1">
              <Sparkles className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-wider text-[#777C76] dark:text-[#F1EBD9]/60">
                RAG Ready
              </span>
            </div>
            <p className="text-2xl font-bold text-[#073B25] dark:text-white">
              {totalIndexedDocs} Indexed
            </p>
          </div>
        </div>

        {/* 3. Drag & Drop Upload Zone */}
        <div className="space-y-3">
          <h2 className="text-[16px] font-bold text-[#073B25] dark:text-white">
            Upload New Study Material
          </h2>
          <DocumentUploader onUploadSuccess={fetchDocuments} />
        </div>

        {/* 4. Ingested Documents List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-bold text-[#073B25] dark:text-white">
              Indexed Study Materials
            </h2>
            <span className="text-xs text-[#777C76] dark:text-[#F1EBD9]/60 font-medium">
              Showing {documents.length} documents
            </span>
          </div>

          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-2 text-[#777C76]">
              <Loader2 className="w-6 h-6 animate-spin text-[#D6A928]" />
              <p className="text-xs font-medium">Loading Document Vault...</p>
            </div>
          ) : (
            <DocumentList
              documents={documents}
              onInspectChunks={(docId) => setInspectingDocId(docId)}
              onRefresh={fetchDocuments}
            />
          )}
        </div>

        {/* 5. Chunk Inspector Modal Portal */}
        {inspectingDocId && (
          <ChunkInspectorModal
            documentId={inspectingDocId}
            onClose={() => setInspectingDocId(null)}
          />
        )}
      </div>
    </div>
  );
};

export default DocumentsPage;
