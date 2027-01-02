// frontend/src/components/DeckExportModal.tsx

import React, { useState } from "react";
import {
  X,
  Download,
  Copy,
  Check,
  FileText,
  FileSpreadsheet,
  FileCode,
  Sparkles,
} from "lucide-react";
import { FlashcardDeck, Flashcard, ExportFormat } from "../types/flashcard";

interface DeckExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  deck: FlashcardDeck;
  cards: Flashcard[];
}

export const DeckExportModal: React.FC<DeckExportModalProps> = ({
  isOpen,
  onClose,
  deck,
  cards,
}) => {
  const [format, setFormat] = useState<ExportFormat>("anki");
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  // Generate serialized payload based on format
  const generateExportContent = (): {
    content: string;
    mimeType: string;
    extension: string;
  } => {
    if (format === "anki") {
      // Anki Tab-Separated Values (TSV)
      // Front \t Back \t Tags (space-separated)
      const lines = cards.map((c) => {
        const cleanFront = c.front
          .replace(/\t/g, " ")
          .replace(/\r\n|\n/g, "<br>");
        const cleanBack = c.back
          .replace(/\t/g, " ")
          .replace(/\r\n|\n/g, "<br>");
        const cleanTags = (c.tags || []).join(" ");
        return `${cleanFront}\t${cleanBack}\t${cleanTags}`;
      });
      return {
        content: lines.join("\n"),
        mimeType: "text/tab-separated-values;charset=utf-8",
        extension: "txt",
      };
    }

    if (format === "csv") {
      // RFC 4180 Standard CSV
      const escapeCsv = (val?: string) => {
        if (!val) return '""';
        return `"${val.replace(/"/g, '""')}"`;
      };

      const header = [
        "Front",
        "Back",
        "Hint",
        "Tags",
        "State",
        "IntervalDays",
        "EaseFactor",
      ];

      const rows = cards.map((c) => [
        escapeCsv(c.front),
        escapeCsv(c.back),
        escapeCsv(c.hint || (c.hints ? c.hints.join(", ") : "")),
        escapeCsv((c.tags || []).join(";")),
        escapeCsv(c.state || "new"),
        (c.interval_days ?? 0).toString(),
        (c.ease_factor ?? 2.5).toFixed(2),
      ]);

      const csvContent = [
        header.join(","),
        ...rows.map((r) => r.join(",")),
      ].join("\n");

      return {
        content: csvContent,
        mimeType: "text/csv;charset=utf-8",
        extension: "csv",
      };
    }

    // JSON Format
    const jsonExport = {
      version: "1.0",
      exported_at: new Date().toISOString(),
      deck: {
        title: deck.title,
        description: deck.description,
        tags: deck.tags,
        target_mastery: deck.target_mastery,
        total_cards: cards.length,
      },
      cards: cards.map((c) => ({
        front: c.front,
        back: c.back,
        hint: c.hint || (c.hints ? c.hints.join(", ") : ""),
        tags: c.tags,
        state: c.state || "new",
        repetitions: c.repetitions ?? 0,
        interval_days: c.interval_days ?? 0,
        ease_factor: c.ease_factor ?? 2.5,
        due_date: c.due_date || c.next_review || new Date().toISOString(),
      })),
    };

    return {
      content: JSON.stringify(jsonExport, null, 2),
      mimeType: "application/json;charset=utf-8",
      extension: "json",
    };
  };

  const handleDownload = () => {
    const { content, mimeType, extension } = generateExportContent();
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const sanitizedTitle = deck.title
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_");
    const filename = `${sanitizedTitle}_export.${extension}`;
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyClipboard = async () => {
    const { content } = generateExportContent();
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const { content } = generateExportContent();
  const previewLines = content.split("\n").slice(0, 12).join("\n");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#252A26]/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#FAF7ED] border-2 border-[#073B25] rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b-2 border-[#DEDCCF] bg-[#FFFFFF] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7ED] border-2 border-[#073B25] flex items-center justify-center text-[#073B25]">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-[#073B25]">
                Export Studio
              </h2>
              <p className="text-xs text-[#777C76]">
                Exporting {cards.length} cards from &ldquo;{deck.title}&rdquo;
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-[#777C76] hover:text-[#073B25] hover:bg-[#FAF7ED] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Format Selector */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5 bg-[#FAF7ED]">
          <div>
            <label className="block text-xs font-bold text-[#073B25] uppercase tracking-wider mb-2">
              Select Export Format
            </label>
            <div className="grid grid-cols-3 gap-2.5">
              {/* Anki Option */}
              <button
                type="button"
                onClick={() => setFormat("anki")}
                className={`p-3.5 rounded-xl border-2 flex flex-col items-center text-center transition-all ${
                  format === "anki"
                    ? "border-[#073B25] bg-[#FFFFFF] shadow-sm"
                    : "border-[#DEDCCF] bg-[#F1EBD9] hover:border-[#073B25]/50"
                }`}
              >
                <FileText
                  className={`w-6 h-6 mb-1.5 ${format === "anki" ? "text-[#073B25]" : "text-[#777C76]"}`}
                />
                <span className="font-bold text-xs text-[#073B25]">
                  Anki (.txt)
                </span>
                <span className="text-[10px] text-[#777C76] mt-0.5">
                  Tab-separated values
                </span>
              </button>

              {/* CSV Option */}
              <button
                type="button"
                onClick={() => setFormat("csv")}
                className={`p-3.5 rounded-xl border-2 flex flex-col items-center text-center transition-all ${
                  format === "csv"
                    ? "border-[#073B25] bg-[#FFFFFF] shadow-sm"
                    : "border-[#DEDCCF] bg-[#F1EBD9] hover:border-[#073B25]/50"
                }`}
              >
                <FileSpreadsheet
                  className={`w-6 h-6 mb-1.5 ${format === "csv" ? "text-[#073B25]" : "text-[#777C76]"}`}
                />
                <span className="font-bold text-xs text-[#073B25]">
                  CSV (.csv)
                </span>
                <span className="text-[10px] text-[#777C76] mt-0.5">
                  Spreadsheet table
                </span>
              </button>

              {/* JSON Option */}
              <button
                type="button"
                onClick={() => setFormat("json")}
                className={`p-3.5 rounded-xl border-2 flex flex-col items-center text-center transition-all ${
                  format === "json"
                    ? "border-[#073B25] bg-[#FFFFFF] shadow-sm"
                    : "border-[#DEDCCF] bg-[#F1EBD9] hover:border-[#073B25]/50"
                }`}
              >
                <FileCode
                  className={`w-6 h-6 mb-1.5 ${format === "json" ? "text-[#073B25]" : "text-[#777C76]"}`}
                />
                <span className="font-bold text-xs text-[#073B25]">
                  JSON (.json)
                </span>
                <span className="text-[10px] text-[#777C76] mt-0.5">
                  Full metadata
                </span>
              </button>
            </div>
          </div>

          {/* Export Instructions */}
          <div className="p-3 bg-[#FFFFFF] border border-[#DEDCCF] rounded-xl text-xs text-[#252A26] space-y-1">
            <div className="flex items-center space-x-1.5 font-bold text-[#073B25]">
              <Sparkles className="w-3.5 h-3.5 text-[#D6A928]" />
              <span>Import Compatibility</span>
            </div>
            {format === "anki" && (
              <p className="text-[#777C76] text-[11px] leading-relaxed">
                In Anki, choose <strong>File &gt; Import</strong>, select the
                generated <code>.txt</code> file, and ensure field separator is
                set to <strong>Tab</strong> with HTML allowed.
              </p>
            )}
            {format === "csv" && (
              <p className="text-[#777C76] text-[11px] leading-relaxed">
                Compatible with Microsoft Excel, Google Sheets, Apple Numbers,
                and Quizlet CSV import.
              </p>
            )}
            {format === "json" && (
              <p className="text-[#777C76] text-[11px] leading-relaxed">
                Raw schema export with all SuperMemo-2 mathematical parameters
                and study state logs.
              </p>
            )}
          </div>

          {/* Preview Box */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-[#073B25] uppercase tracking-wider">
                Raw Content Preview
              </label>
              <span className="text-[10px] text-[#777C76]">
                First {cards.length} items
              </span>
            </div>
            <pre className="p-3 bg-[#252A26] text-[#FAF7ED] font-mono text-[11px] rounded-xl overflow-x-auto max-h-36 leading-tight border-2 border-[#073B25]">
              {previewLines}
              {content.split("\n").length > 12 &&
                "\n... [Remaining lines truncated for preview]"}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-[#FFFFFF] border-t-2 border-[#DEDCCF] flex items-center justify-between">
          <button
            type="button"
            onClick={handleCopyClipboard}
            className="flex items-center space-x-1.5 px-4 py-2 border-2 border-[#DEDCCF] text-[#073B25] font-bold text-xs rounded-xl hover:bg-[#FAF7ED] transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#073B25]" />
                <span>Copied to Clipboard!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-[#777C76]" />
                <span>Copy Raw Text</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center space-x-2 px-6 py-2.5 bg-[#073B25] text-[#FAF7ED] font-bold text-xs rounded-xl hover:bg-[#052D1B] transition-colors shadow-md"
          >
            <Download className="w-4 h-4 text-[#B7D82D]" />
            <span>Download {format.toUpperCase()}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
