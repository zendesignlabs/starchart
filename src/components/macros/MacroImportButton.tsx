"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface ImportResult {
  created: number;
  skipped: number;
  errors: Array<{ triggerKey: string; reason: string }>;
}

interface MacroImportButtonProps {
  onSuccess: () => void;
}

export default function MacroImportButton({ onSuccess }: MacroImportButtonProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setResult(null);
    setFetchError(null);

    try {
      const text = await files[0].text();

      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        setFetchError("File is not valid JSON");
        return;
      }

      // Support both { macros: [...] } (app export format) and bare [...] array
      let macros: unknown[];
      if (Array.isArray(parsed)) {
        macros = parsed;
      } else if (
        parsed !== null &&
        typeof parsed === "object" &&
        "macros" in parsed &&
        Array.isArray((parsed as { macros: unknown }).macros)
      ) {
        macros = (parsed as { macros: unknown[] }).macros;
      } else {
        setFetchError("No Library entries array found in file");
        return;
      }

      const res = await fetch("/api/macros/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ macros }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setFetchError((data as { error?: string }).error ?? "Import failed — please try again");
      } else {
        const data: ImportResult = await res.json();
        setResult(data);
        onSuccess();
        setTimeout(() => {
          setResult(null);
        }, 8000);
      }
    } catch {
      setFetchError("Network error — please try again");
    } finally {
      setIsUploading(false);
      // Reset input so same file can be re-selected
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className="flex flex-col">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        variant="outline"
        disabled={isUploading}
        onClick={() => fileInputRef.current?.click()}
      >
        {isUploading ? "Importing..." : "Import JSON"}
      </Button>

      {result && (
        <div className="mt-2">
          <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2">
            {result.created} imported, {result.skipped} skipped
          </div>
          {result.errors.length > 0 && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2 mt-1">
              {result.errors.map((err) => (
                <div key={err.triggerKey}>
                  <span className="font-medium">{err.triggerKey}:</span> {err.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {fetchError && (
        <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2 mt-2">
          {fetchError}
        </div>
      )}
    </div>
  );
}
