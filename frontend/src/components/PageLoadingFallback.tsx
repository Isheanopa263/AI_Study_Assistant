import React from "react";
import { Loader2, BookOpen } from "lucide-react";

export interface PageLoadingFallbackProps {
  message?: string;
}

export const PageLoadingFallback: React.FC<PageLoadingFallbackProps> = ({
  message = "Loading workspace module...",
}) => {
  return (
    <div className="h-full w-full min-h-[300px] flex flex-col items-center justify-center bg-[#FAF7ED] p-6">
      <div className="relative mb-4">
        {/* Outer Circular Pulse Plate */}
        <div className="w-14 h-14 rounded-2xl bg-[#F1EBD9] border-2 border-[#DEDCCF] flex items-center justify-center text-[#073B25]">
          <BookOpen className="w-6 h-6 stroke-[2]" />
        </div>
        <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[#B7D82D] text-[#073B25] flex items-center justify-center shadow-sm">
          <Loader2 className="w-3.5 h-3.5 animate-spin stroke-[2.5]" />
        </div>
      </div>

      <p className="text-sm font-semibold text-[#073B25] tracking-wide">
        {message}
      </p>
      <p className="text-xs text-[#777C76] mt-1">
        Preparing verified study context
      </p>
    </div>
  );
};
