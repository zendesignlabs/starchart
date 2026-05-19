"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

interface ImportResult {
  created: number;
  updated: number;
  errors: Array<{ filename: string; reason: string }>;
}

interface SFchtImportButtonProps {
  onSuccess: () => void;
}

export default function SFchtImportButton({ onSuccess }: SFchtImportButtonProps) {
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

    const formData = new FormData();
    for (const file of Array.from(files)) {
      formData.append("files", file);
    }

    try {
      const res = await fetch("/api/people/import", {
        method: "POST",
        body: formData,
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
      // Reset input so same files can be re-selected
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
        accept=".SFcht,.sfcht"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
      <Button
        variant="outline"
        disabled={isUploading}
        onClick={() => fileInputRef.current?.click()}
      >
        {isUploading ? "Importing..." : "Import .SFcht"}
      </Button>

      {result && (
        <div className="mt-2">
          <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded px-3 py-2">
            {result.created} created{result.updated > 0 ? `, ${result.updated} updated` : ""}
          </div>
          {result.errors.length > 0 && (
            <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2 mt-1">
              {result.errors.map((err) => (
                <div key={err.filename}>
                  <span className="font-medium">{err.filename}:</span> {err.reason}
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
