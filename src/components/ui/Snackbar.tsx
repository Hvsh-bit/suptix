"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

type SnackbarTone = "info" | "success" | "error";

interface SnackbarItem {
  id: string;
  message: string;
  tone: SnackbarTone;
}

interface SnackbarContextValue {
  showSnackbar: (message: string, tone?: SnackbarTone) => void;
}

const SnackbarContext = createContext<SnackbarContextValue | null>(null);

export function SnackbarProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<SnackbarItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showSnackbar = useCallback(
    (message: string, tone: SnackbarTone = "info") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setItems((prev) => [...prev.slice(-2), { id, message, tone }]);
      setTimeout(() => dismiss(id), 4600);
    },
    [dismiss]
  );

  const value = useMemo(() => ({ showSnackbar }), [showSnackbar]);

  return (
    <SnackbarContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 left-4 sm:left-auto z-50 flex flex-col gap-2 sm:w-[390px] pointer-events-none"
      >
        {items.map((item) => {
          const toneStyle = {
            success: {
              border: "border-[#B7F000]/40",
              icon: <CheckCircle2 className="h-4 w-4 text-[#B7F000] shrink-0" />,
            },
            error: {
              border: "border-[#FF3030]/45",
              icon: <AlertCircle className="h-4 w-4 text-[#FF3030] shrink-0" />,
            },
            info: {
              border: "border-[#FF5A00]/45",
              icon: <Info className="h-4 w-4 text-[#FF5A00] shrink-0" />,
            },
          }[item.tone];

          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto glass-panel rounded-[14px] px-4 py-3 border ${toneStyle.border} flex items-center justify-between gap-3 shadow-2xl`}
            >
              <div className="flex items-center gap-2.5 text-sm text-[#F2F2F2]">
                {toneStyle.icon}
                <span>{item.message}</span>
              </div>
              <button
                type="button"
                aria-label="Cerrar notificación"
                onClick={() => dismiss(item.id)}
                className="p-1 rounded-full text-[#777777] hover:text-[#F2F2F2] hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  const ctx = useContext(SnackbarContext);
  if (!ctx) {
    throw new Error("useSnackbar debe utilizarse dentro de SnackbarProvider.");
  }
  return ctx;
}
