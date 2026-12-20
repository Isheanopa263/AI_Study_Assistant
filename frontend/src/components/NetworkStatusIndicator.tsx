import React, { useState, useEffect } from "react";
import { WifiOff, Wifi, RefreshCw } from "lucide-react";

export const NetworkStatusIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [wasOffline, setWasOffline] = useState<boolean>(false);
  const [showRestoredNotice, setShowRestoredNotice] = useState<boolean>(false);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (wasOffline) {
        setShowRestoredNotice(true);
        const timer = setTimeout(() => {
          setShowRestoredNotice(false);
          setWasOffline(false);
        }, 3500);
        return () => clearTimeout(timer);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      setWasOffline(true);
      setShowRestoredNotice(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [wasOffline]);

  const handleManualCheck = () => {
    setIsOnline(navigator.onLine);
    if (navigator.onLine && wasOffline) {
      setShowRestoredNotice(true);
      setTimeout(() => {
        setShowRestoredNotice(false);
        setWasOffline(false);
      }, 3000);
    }
  };

  // Case 1: Device is completely offline
  if (!isOnline) {
    return (
      <aside
        aria-live="assertive"
        className="fixed bottom-4 right-4 z-50 max-w-md bg-[#252A26] border-2 border-[#D6A928] text-[#FAF7ED] px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 animate-fade-in"
      >
        <div className="w-8 h-8 rounded-lg bg-[#D6A928] text-[#073B25] flex items-center justify-center shrink-0">
          <WifiOff className="w-4 h-4 stroke-[2.2]" />
        </div>
        <div className="flex-1 text-xs">
          <p className="font-bold text-[#FAF7ED]">You are currently offline</p>
          <p className="text-[#DEDCCF]">
            AI responses and sync will resume once reconnected.
          </p>
        </div>
        <button
          type="button"
          onClick={handleManualCheck}
          className="p-1.5 rounded-lg bg-[#F1EBD9] text-[#073B25] hover:bg-[#DEDCCF] transition-colors"
          title="Retry Connection"
          aria-label="Retry connection check"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </aside>
    );
  }

  // Case 2: Connection was lost and has just been restored
  if (showRestoredNotice) {
    return (
      <aside
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 max-w-sm bg-[#073B25] border-2 border-[#B7D82D] text-[#FAF7ED] px-4 py-2.5 rounded-xl shadow-lg flex items-center gap-3 animate-fade-in"
      >
        <div className="w-7 h-7 rounded-lg bg-[#B7D82D] text-[#073B25] flex items-center justify-center shrink-0">
          <Wifi className="w-4 h-4 stroke-[2.5]" />
        </div>
        <div className="text-xs">
          <p className="font-bold text-[#FAF7ED]">Connection restored</p>
          <p className="text-[#B7D82D]">Workspace is synchronized.</p>
        </div>
      </aside>
    );
  }

  return null;
};
