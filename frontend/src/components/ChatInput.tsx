/**
 * src/components/ChatInput.tsx
 * ============================================================================
 * Multiline Auto-Expanding Chat Input Component.
 * Supports Shift+Enter line breaks, dynamic scrollHeight, and submit triggers.
 * ============================================================================
 */

import React, { useState, useRef, useEffect } from "react";
import { Send, Loader2, CornerDownLeft, Sparkles } from "lucide-react";

interface ChatInputProps {
  onSendMessage: (message: string) => void;
  isSending: boolean;
  placeholder?: string;
  disabled?: boolean;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  isSending,
  placeholder = "Ask your Socratic tutor a question...",
  disabled = false,
}) => {
  const [content, setContent] = useState<string>("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  /**
   * Auto-resize textarea height up to 160px.
   */
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    const newHeight = Math.min(textarea.scrollHeight, 160);
    textarea.style.height = `${Math.max(newHeight, 48)}px`;
  }, [content]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || isSending || disabled) return;

    onSendMessage(trimmed);
    setContent("");

    // Reset textarea height to default single row
    if (textareaRef.current) {
      textareaRef.current.style.height = "48px";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const isSubmitDisabled = !content.trim() || isSending || disabled;

  return (
    <div className="w-full bg-white dark:bg-[#073B25] border border-[#DEDCCF] dark:border-[#052D1B] rounded-2xl shadow-sm transition-all focus-within:border-[#D6A928]">
      <form onSubmit={handleSubmit} className="p-3">
        {/* Dynamic Textarea */}
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled || isSending}
          rows={1}
          className="w-full resize-none bg-transparent text-[#252A26] dark:text-[#FAF7ED] text-sm placeholder-[#777C76] dark:placeholder-[#F1EBD9]/50 focus:outline-hidden leading-relaxed px-1 py-1"
        />

        {/* Action Controls & Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-[#DEDCCF]/60 dark:border-[#052D1B] mt-2">
          {/* Socratic Helper Indicator */}
          <div className="flex items-center space-x-1.5 text-[11px] text-[#777C76] dark:text-[#F1EBD9]/60">
            <Sparkles className="w-3.5 h-3.5 text-[#D6A928]" />
            <span className="hidden sm:inline">Press</span>
            <kbd className="px-1.5 py-0.5 rounded bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 font-mono text-[10px] text-[#073B25] dark:text-[#FAF7ED]">
              Enter
            </kbd>
            <span className="hidden sm:inline">to send,</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[#FAF7ED] dark:bg-[#052D1B] border border-[#DEDCCF] dark:border-[#777C76]/30 font-mono text-[10px] text-[#073B25] dark:text-[#FAF7ED]">
              Shift + Enter
            </kbd>
            <span className="hidden sm:inline">for newline</span>
          </div>

          {/* Submit Action Button */}
          <button
            type="submit"
            disabled={isSubmitDisabled}
            aria-label="Send message"
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#073B25] hover:bg-[#052D1B] text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed transition-colors select-none"
          >
            {isSending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B7D82D]" />
                <span>Thinking...</span>
              </>
            ) : (
              <>
                <span>Send</span>
                <CornerDownLeft className="w-3.5 h-3.5 text-[#D6A928]" />
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChatInput;
