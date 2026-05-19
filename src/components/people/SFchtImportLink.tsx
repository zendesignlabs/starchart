"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function SFchtImportLink() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const router = useRouter();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append("files", f));
      const res = await fetch("/api/people/import", { method: "POST", body: formData });
      if (res.ok) router.refresh();
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept=".SFcht,.sfcht"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={isUploading}
        className="underline text-text-secondary hover:text-text-primary transition-colors"
      >
        {isUploading ? "Importing..." : "import from Solar Fire (.SFcht)"}
      </button>
    </>
  );
}
