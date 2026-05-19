"use client";

import { Check, Loader2, AlertCircle } from "lucide-react";

type Props = {
  status: "saved" | "saving" | "error";
  onRetry?: () => void;
};

export function SaveStatus({ status, onRetry }: Props) {
  if (status === "saving") {
    return (
      <span className="flex items-center gap-1 text-sm text-text-secondary font-medium">
        <Loader2 className="h-3 w-3 animate-spin" />
        Saving&hellip;
      </span>
    );
  }

  if (status === "error") {
    return (
      <span className="flex items-center gap-1 text-sm text-[#FF0000] font-bold">
        <AlertCircle className="h-3 w-3" />
        Error saving
        {onRetry && (
          <button
            onClick={onRetry}
            className="ml-1 font-bold underline text-[#FF0000] hover:opacity-70"
          >
            Retry
          </button>
        )}
      </span>
    );
  }

  // saved
  return (
    <span className="flex items-center gap-1 text-sm text-text-secondary font-medium">
      <Check className="h-3 w-3" />
      Saved
    </span>
  );
}
