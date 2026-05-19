"use client";

import { useState, useRef } from "react";
import { X } from "lucide-react";
import type { MacroImage } from "@/types/macro";

interface MacroImageUploadProps {
  macroId: string;
  images: MacroImage[];
  onChange: (images: MacroImage[]) => void;
}

export function MacroImageUpload({ macroId, images, onChange }: MacroImageUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleAltChange(key: string, val: string) {
    const updated = images.map((img) => (img.key === key ? { ...img, alt: val } : img));
    onChange(updated);
  }

  function handleCaptionChange(key: string, val: string) {
    const updated = images.map((img) => (img.key === key ? { ...img, caption: val } : img));
    onChange(updated);
  }

  async function persistImages(current: MacroImage[]) {
    await fetch(`/api/macros/${macroId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images: current }),
    });
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/macros/${macroId}/images`, {
        method: "POST",
        body: fd,
      });

      if (!res.ok) {
        const data = await res.json();
        setUploadError(data.error ?? "Upload failed");
        return;
      }

      const newImage: MacroImage = await res.json();
      onChange([...images, newImage]);
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setIsUploading(false);
      // Reset file input so the same file can be uploaded again if needed
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleDelete(key: string) {
    try {
      const res = await fetch(`/api/macros/${macroId}/images`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key }),
      });
      if (!res.ok) return;
      onChange(images.filter((i) => i.key !== key));
    } catch {
      // Silently fail — UI stays consistent
    }
  }

  return (
    <div className="space-y-3">
      <label className="block text-xs font-medium text-neutral-500">Images</label>

      {images.length > 0 && (
        <div className="space-y-2">
          {images.map((img) => (
            <div
              key={img.key}
              className="flex items-start gap-3 p-2 border border-neutral-200 rounded-md bg-white"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt={img.alt}
                className="w-16 h-16 object-cover rounded shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <input
                  type="text"
                  value={img.alt}
                  onChange={(e) => handleAltChange(img.key, e.target.value)}
                  onBlur={() => persistImages(images)}
                  placeholder="Alt text"
                  className="w-full text-xs border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:border-neutral-400"
                />
                <input
                  type="text"
                  value={img.caption}
                  onChange={(e) => handleCaptionChange(img.key, e.target.value)}
                  onBlur={() => persistImages(images)}
                  placeholder="Caption (optional)"
                  className="w-full text-xs border border-neutral-200 rounded px-2 py-1 focus:outline-none focus:border-neutral-400"
                />
              </div>
              <button
                onClick={() => handleDelete(img.key)}
                className="shrink-0 text-red-400 hover:text-red-600 p-1"
                aria-label="Delete image"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={handleFileChange}
          disabled={isUploading}
        />
        <span className="px-3 py-1.5 text-xs border border-neutral-200 rounded-md hover:border-neutral-400 bg-white">
          {isUploading ? "Uploading..." : "+ Add image"}
        </span>
      </label>

      {uploadError && <p className="text-xs text-red-600">{uploadError}</p>}
    </div>
  );
}
