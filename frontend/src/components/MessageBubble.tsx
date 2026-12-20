/**
 * src/components/MessageBubble.tsx
 * ============================================================================
 * Socratic Chat Message Bubble with Markdown, LaTeX & Code Syntax Support.
 * Renders AST-safe markdown, KaTeX formulas, citations, and copyable code blocks.
 * ============================================================================
 */

import React, { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

import { ChatMessage, RAGCitation } from "../types/api";
import {
  User,
  Bot,
  Copy,
  Check,
  BookOpen,
  Calendar,
  Sparkles,
} from "lucide-react";

interface MessageBubbleProps {
  message: ChatMessage;
  onCitationClick?: (citation: RAGCitation) => void;
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  onCitationClick,
}) => {
  const isUser = message.role === "user";
  const [copiedCodeIndex, setCopiedCodeIndex] = useState<number | null>(null);

  const handleCopyCode = (codeText: string, index: number) => {
    navigator.clipboard.writeText(codeText);
    setCopiedCodeIndex(index);
    setTimeout(() => {
      setCopiedCodeIndex(null);
    }, 2000);
  };

  const formatTimestamp = (dateString?: string): string => {
    if (!dateString) return "";
    try {
      const date = new Date(dateString);
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return "";
    }
  };

  return (
    <div
      className={`w-full flex ${isUser ? "justify-end" : "justify-start"} my-3`}
    >
      <div
        className={`flex max-w-[92%] sm:max-w-[85%] md:max-w-[78%] space-x-3 ${
          isUser ? "flex-row-reverse space-x-reverse" : "flex-row"
        }`}
      >
        {/* Role Icon Avatar */}
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 select-none ${
            isUser
              ? "bg-[#B7D82D] text-[#073B25] font-bold"
              : "bg-[#073B25] text-[#D6A928] border border-[#D6A928]/40"
          }`}
        >
          {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
        </div>

        {/* Message Content Container */}
        <div className="flex-1">
          {/* Bubble Surface */}
          <div
            className={`p-4 rounded-2xl border ${
              isUser
                ? "bg-[#FAF7ED] dark:bg-[#052D1B] border-[#DEDCCF] dark:border-[#B7D82D]/40 text-[#252A26] dark:text-[#FAF7ED]"
                : "bg-white dark:bg-[#073B25] border-[#DEDCCF] dark:border-[#052D1B] text-[#252A26] dark:text-[#FAF7ED] shadow-xs"
            }`}
          >
            {/* Sender Heading */}
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#DEDCCF]/50 dark:border-[#052D1B]">
              <span className="text-[12px] font-bold text-[#073B25] dark:text-[#D6A928] uppercase tracking-wider flex items-center space-x-1">
                <span>{isUser ? "Student" : "Socratic AI Tutor"}</span>
                {!isUser && <Sparkles className="w-3 h-3 text-[#B7D82D]" />}
              </span>

              {message.created_at && (
                <span className="text-[10px] text-[#777C76] dark:text-[#F1EBD9]/60 flex items-center space-x-1">
                  <Calendar className="w-2.5 h-2.5" />
                  <span>{formatTimestamp(message.created_at)}</span>
                </span>
              )}
            </div>

            {/* Markdown Body */}
            <div className="text-[14px] leading-relaxed break-words space-y-3 prose dark:prose-invert max-w-none">
              <ReactMarkdown
                remarkPlugins={[remarkGfm, remarkMath]}
                rehypePlugins={[rehypeKatex]}
                components={{
                  // Custom Code Block Renderer
                  code({ node, className, children, ...props }) {
                    const match = /language-(\w+)/.exec(className || "");
                    const codeString = String(children).replace(/\n$/, "");
                    const isInline = !match && !String(children).includes("\n");

                    if (isInline) {
                      return (
                        <code
                          className="px-1.5 py-0.5 rounded bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 font-mono text-[12px] text-[#073B25] dark:text-[#B7D82D]"
                          {...props}
                        >
                          {children}
                        </code>
                      );
                    }

                    const codeIndex = Math.random();

                    return (
                      <div className="rounded-xl overflow-hidden my-3 border border-[#DEDCCF] dark:border-[#052D1B] bg-[#052D1B] text-white">
                        {/* Code Header Bar */}
                        <div className="bg-[#073B25] px-3.5 py-1.5 flex items-center justify-between text-[11px] font-mono border-b border-[#052D1B]">
                          <span className="text-[#D6A928] font-bold uppercase">
                            {match ? match[1] : "code"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopyCode(codeString, codeIndex)
                            }
                            className="inline-flex items-center space-x-1 text-[#F1EBD9] hover:text-[#B7D82D] transition-colors"
                          >
                            {copiedCodeIndex === codeIndex ? (
                              <>
                                <Check className="w-3 h-3 text-[#B7D82D]" />
                                <span className="text-[10px]">Copied</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span className="text-[10px]">Copy</span>
                              </>
                            )}
                          </button>
                        </div>
                        {/* Code Content */}
                        <pre className="p-3 text-[12px] font-mono overflow-x-auto leading-normal bg-[#052D1B] text-[#FAF7ED]">
                          <code>{codeString}</code>
                        </pre>
                      </div>
                    );
                  },
                  // Custom Table Renderer
                  table({ children }) {
                    return (
                      <div className="overflow-x-auto my-3 border border-[#DEDCCF] dark:border-[#052D1B] rounded-xl">
                        <table className="w-full text-left text-xs border-collapse">
                          {children}
                        </table>
                      </div>
                    );
                  },
                  th({ children }) {
                    return (
                      <th className="bg-[#FAF7ED] dark:bg-[#052D1B] p-2.5 font-bold border-b border-[#DEDCCF] dark:border-[#777C76]/30 text-[#073B25] dark:text-white">
                        {children}
                      </th>
                    );
                  },
                  td({ children }) {
                    return (
                      <td className="p-2.5 border-b border-[#DEDCCF]/60 dark:border-[#777C76]/20">
                        {children}
                      </td>
                    );
                  },
                }}
              >
                {message.content}
              </ReactMarkdown>
            </div>

            {/* RAG Citations Strip */}
            {message.citations && message.citations.length > 0 && (
              <div className="mt-4 pt-3 border-t border-[#DEDCCF] dark:border-[#052D1B]">
                <div className="flex items-center space-x-1.5 text-[11px] font-bold text-[#073B25] dark:text-[#D6A928] uppercase tracking-wider mb-2">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Verified Study Citations</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {message.citations.map((citation, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        onCitationClick && onCitationClick(citation)
                      }
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#D6A928]/40 hover:border-[#B7D82D] text-[11px] text-[#073B25] dark:text-[#FAF7ED] transition-colors"
                    >
                      <span className="font-semibold truncate max-w-[150px]">
                        {citation.filename}
                      </span>
                      <span className="text-[#D6A928] font-mono">
                        [p.{citation.chunk_index + 1}]
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default MessageBubble;
