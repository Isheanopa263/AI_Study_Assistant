/**
 * src/components/ChunkInspectorModal.tsx
 * ============================================================================
 * Deep Vector Chunk & RAG Embedding Inspection Dialog.
 * Displays extracted text segments, token metrics, and embedding states.
 * ============================================================================
 */
import React, { useState, useEffect, useCallback } from "react";
import { DocumentDetailResponse } from "../types/api";
import { documentsApi } from "../api/services";
import {
  X,
  Layers,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  FileText,
  Sparkles,
  Hash,
} from "lucide-react";

interface ChunkInspectorModalProps {
  documentId: string;
  onClose: () => void;
}

export const ChunkInspectorModal: React.FC<ChunkInspectorModalProps> = ({
  documentId,
  onClose,
}) => {
  const [detail, setDetail] = useState<DocumentDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedChunkIndex, setCopiedChunkIndex] = useState<number | null>(null);

  const fetchDocumentDetail = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const data = await documentsApi.getById(documentId);
      setDetail(data);
    } catch {
      setError(
        "Unable to load document chunk details. Please verify backend connection.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    fetchDocumentDetail();
  }, [fetchDocumentDetail]);

  /**
   * Escape key listener to close modal.
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const handleCopyChunk = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedChunkIndex(index);
    setTimeout(() => {
      setCopiedChunkIndex(null);
    }, 2000);
  };

  const documentName =
    detail?.document?.filename ||
    detail?.document?.title ||
    "Document Chunk Inspector";
  const chunksCount = detail?.chunks?.length || 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#052D1B]/70 backdrop-blur-xs select-none">
      <div className="bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in duration-150">
        {/* Modal Header */}
        <div className="bg-[#073B25] text-white px-6 py-4 flex items-center justify-between border-b border-[#052D1B]">
          <div className="flex items-center space-x-3 truncate">
            <div className="w-10 h-10 rounded-xl bg-[#052D1B] border border-[#D6A928]/40 flex items-center justify-center text-[#D6A928] flex-shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="truncate">
              <h3 className="text-[17px] font-bold text-white truncate leading-tight">
                {documentName}
              </h3>
              <p className="text-[12px] text-[#B7D82D]">
                {chunksCount} Vector Embeddings Indexed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#F1EBD9] hover:text-[#D6A928] hover:bg-[#052D1B] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Chunk List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-[#FAF7ED] dark:bg-[#052D1B]">
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center space-y-3 text-[#777C76]">
              <Loader2 className="w-7 h-7 animate-spin text-[#D6A928]" />
              <p className="text-sm font-medium">
                Extracting vector chunks from Vault...
              </p>
            </div>
          ) : error ? (
            <div className="p-4 bg-white dark:bg-[#073B25] border border-red-600 rounded-xl flex items-start space-x-3 text-red-600">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span className="text-sm font-medium">{error}</span>
            </div>
          ) : chunksCount === 0 ? (
            <div className="py-12 text-center text-[#777C76] dark:text-[#F1EBD9]/70 text-sm">
              No chunks generated for this document yet.
            </div>
          ) : (
            detail?.chunks?.map((chunk) => (
              <div
                key={chunk.chunk_index}
                className="bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#777C76]/30 rounded-xl p-4 shadow-xs"
              >
                {/* Chunk Card Header */}
                <div className="flex items-center justify-between pb-3 border-b border-[#DEDCCF] dark:border-[#777C76]/20 mb-3">
                  <div className="flex items-center space-x-2">
                    <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-md bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-xs font-bold text-[#073B25] dark:text-[#D6A928]">
                      <Hash className="w-3 h-3 text-[#D6A928]" />
                      <span>Chunk {chunk.chunk_index + 1}</span>
                    </span>
                    <span className="text-xs text-[#777C76] dark:text-[#F1EBD9]/60 font-medium">
                      {chunk.token_count} Tokens
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    {/* Embedding Indicator Badge */}
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-[#B7D82D]/15 border border-[#B7D82D]/40 text-[11px] font-semibold text-[#073B25] dark:text-[#B7D82D]">
                      <Sparkles className="w-3 h-3 text-[#B7D82D]" />
                      <span>768d Vector Ready</span>
                    </span>
                    {/* Copy Snippet Button */}
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyChunk(chunk.text_content, chunk.chunk_index)
                      }
                      title="Copy chunk text"
                      className="p-1 rounded-md text-[#777C76] hover:text-[#073B25] dark:hover:text-[#D6A928] hover:bg-[#F1EBD9] dark:hover:bg-[#052D1B] transition-colors"
                    >
                      {copiedChunkIndex === chunk.chunk_index ? (
                        <Check className="w-3.5 h-3.5 text-[#B7D82D]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                {/* Chunk Text Content */}
                <p className="text-[13px] text-[#252A26] dark:text-[#FAF7ED] leading-relaxed whitespace-pre-wrap font-mono bg-[#FAF7ED] dark:bg-[#052D1B] p-3 rounded-lg border border-[#DEDCCF] dark:border-[#777C76]/20">
                  {chunk.text_content}
                </p>
              </div>
            ))
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-white dark:bg-[#073B25] px-6 py-3.5 border-t border-[#DEDCCF] dark:border-[#052D1B] flex items-center justify-between text-xs text-[#777C76] dark:text-[#F1EBD9]/70">
          <div className="flex items-center space-x-2">
            <FileText className="w-4 h-4 text-[#D6A928]" />
            <span>
              Format: {(detail?.document?.file_type || "docx").toUpperCase()}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-[#073B25] hover:bg-[#052D1B] text-white font-semibold transition-colors"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};

export default ChunkInspectorModal;
