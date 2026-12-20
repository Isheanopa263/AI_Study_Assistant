import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { Compass, FileText, MessageSquare, ArrowLeft } from "lucide-react";

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="h-full w-full min-h-screen bg-[#FAF7ED] flex items-center justify-center p-6 overflow-y-auto">
      <div className="w-full max-w-md bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-2xl shadow-sm p-8 text-center">
        {/* Compass Navigation Icon Badge */}
        <div className="w-16 h-16 rounded-2xl bg-[#073B25] text-[#B7D82D] flex items-center justify-center mx-auto mb-5 shadow-sm">
          <Compass className="w-8 h-8 stroke-[2.2]" />
        </div>

        {/* 404 Status & Description */}
        <span className="inline-block px-3 py-1 rounded-full bg-[#F1EBD9] text-[#073B25] font-mono text-xs font-bold mb-3 border border-[#DEDCCF]">
          ERROR 404
        </span>
        <h1 className="text-2xl font-bold text-[#073B25] mb-2">
          Page Not Found
        </h1>
        <p className="text-sm text-[#777C76] mb-8 leading-relaxed">
          The requested study path does not exist, may have been relocated, or
          belongs to a session that was concluded.
        </p>

        {/* Navigation Action Stack */}
        <div className="space-y-3">
          <Link
            to="/chat"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#073B25] text-[#FAF7ED] hover:bg-[#052D1B] font-semibold text-sm transition-colors shadow-sm"
          >
            <MessageSquare className="w-4 h-4 stroke-[2.2]" />
            Open AI Study Chat
          </Link>

          <Link
            to="/documents"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#B7D82D] text-[#073B25] hover:bg-[#a6c426] font-semibold text-sm transition-colors shadow-sm"
          >
            <FileText className="w-4 h-4 stroke-[2.2]" />
            View Document Library
          </Link>

          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F1EBD9] text-[#073B25] hover:bg-[#DEDCCF] font-semibold text-sm transition-colors border border-[#DEDCCF]"
          >
            <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
            Go Back to Previous Page
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFoundPage;
