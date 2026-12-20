/**
 * src/components/DocumentUploader.tsx
 * ============================================================================
 * Drag-and-Drop Multi-Format Document Ingestion Component.
 * Supports PDF, DOCX, TXT, and Markdown files with client-side validation.
 * ============================================================================
 */

import React, { useState, useRef } from "react";
import { documentsApi } from "../api/services";
import {
  UploadCloud,
  FileText,
  AlertCircle,
  Loader2,
  CheckCircle2,
  FileType,
} from "lucide-react";

interface DocumentUploaderProps {
  onUploadSuccess: () => void;
}

const MAX_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB
const ALLOWED_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"];

export const DocumentUploader: React.FC<DocumentUploaderProps> = ({
  onUploadSuccess,
}) => {
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccessMessage, setUploadSuccessMessage] = useState<
    string | null
  >(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndUpload = async (file: File) => {
    setUploadError(null);
    setUploadSuccessMessage(null);

    // 1. Extension validation
    const fileExtension = "." + file.name.split(".").pop()?.toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(fileExtension)) {
      setUploadError(
        `Unsupported format (${fileExtension}). Please upload a PDF, DOCX, TXT, or Markdown file.`,
      );
      return;
    }

    // 2. Size validation
    if (file.size > MAX_FILE_SIZE_BYTES) {
      setUploadError(
        `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 20 MB limit.`,
      );
      return;
    }

    // 3. Binary Upload Stream
    try {
      setIsUploading(true);
      const result = await documentsApi.upload(file);
      setUploadSuccessMessage(
        `"${result.filename}" uploaded successfully. Vector chunking and embedding generation started.`,
      );
      onUploadSuccess();
    } catch (err: unknown) {
      const errorMessage =
        err instanceof Error
          ? err.message
          : "Failed to upload document. Please verify the backend connection.";
      setUploadError(errorMessage);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      validateAndUpload(droppedFile);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      validateAndUpload(selectedFile);
    }
  };

  return (
    <div className="w-full">
      {/* Hidden Native File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileInputChange}
        accept=".pdf,.docx,.txt,.md"
        className="hidden"
      />

      {/* Drag & Drop Visual Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all select-none ${
          isDragging
            ? "border-[#B7D82D] bg-[#B7D82D]/10"
            : "border-[#DEDCCF] dark:border-[#052D1B] bg-white dark:bg-[#073B25] hover:border-[#D6A928]"
        }`}
      >
        <div className="flex flex-col items-center justify-center space-y-3">
          {/* Icon Badge */}
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors ${
              isDragging
                ? "bg-[#B7D82D] text-[#073B25]"
                : "bg-[#FAF7ED] dark:bg-[#052D1B] text-[#D6A928] border border-[#D6A928]/40"
            }`}
          >
            {isUploading ? (
              <Loader2 className="w-7 h-7 animate-spin text-[#B7D82D]" />
            ) : (
              <UploadCloud className="w-7 h-7" />
            )}
          </div>

          {/* Heading & Instructions */}
          <div>
            <p className="text-[16px] font-bold text-[#073B25] dark:text-white">
              {isUploading
                ? "Ingesting & Chunking Document..."
                : isDragging
                  ? "Drop study document here"
                  : "Click to upload or drag & drop"}
            </p>
            <p className="text-[13px] text-[#777C76] dark:text-[#F1EBD9]/70 mt-1">
              Supports PDF, DOCX, TXT, and Markdown files up to 20 MB
            </p>
          </div>

          {/* Supported Format Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-[11px] font-semibold text-[#073B25] dark:text-[#FAF7ED]">
              <FileText className="w-3 h-3 text-[#D6A928]" />
              <span>PDF Documents</span>
            </span>
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-[11px] font-semibold text-[#073B25] dark:text-[#FAF7ED]">
              <FileType className="w-3 h-3 text-[#B7D82D]" />
              <span>Word DOCX</span>
            </span>
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-[11px] font-semibold text-[#073B25] dark:text-[#FAF7ED]">
              <FileText className="w-3 h-3 text-[#D6A928]" />
              <span>Plain TXT</span>
            </span>
            <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 text-[11px] font-semibold text-[#073B25] dark:text-[#FAF7ED]">
              <FileText className="w-3 h-3 text-[#B7D82D]" />
              <span>Markdown (.md)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Error Message Banner */}
      {uploadError && (
        <div className="mt-4 p-3.5 bg-white dark:bg-[#052D1B] border border-red-600 rounded-xl flex items-start space-x-3 text-red-700 dark:text-red-300">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-600" />
          <span className="text-[13px] leading-snug font-medium">
            {uploadError}
          </span>
        </div>
      )}

      {/* Success Message Banner */}
      {uploadSuccessMessage && (
        <div className="mt-4 p-3.5 bg-white dark:bg-[#052D1B] border border-[#B7D82D] rounded-xl flex items-start space-x-3 text-[#073B25] dark:text-[#B7D82D]">
          <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5 text-[#B7D82D]" />
          <span className="text-[13px] leading-snug font-medium">
            {uploadSuccessMessage}
          </span>
        </div>
      )}
    </div>
  );
};

export default DocumentUploader;
