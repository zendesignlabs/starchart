"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function NewMacroButton() {
  const router = useRouter();
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    setIsCreating(true);
    try {
      // Generate a unique trigger key from timestamp
      const key = `macro-${Date.now().toString(36)}`;
      const res = await fetch("/api/macros", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Untitled Library Entry",
          category: "planet_angle",
          triggerKey: key,
        }),
      });
      if (!res.ok) throw new Error("Failed to create Library entry");
      const macro = await res.json();
      router.push(`/admin/macros/${macro.id}`);
    } catch {
      setIsCreating(false);
    }
  };

  return (
    <button
      onClick={handleCreate}
      disabled={isCreating}
      className={`px-4 py-2 text-sm font-bold bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all ${isCreating ? "opacity-60 cursor-not-allowed" : ""}`}
    >
      {isCreating ? "Creating..." : "+ New"}
    </button>
  );
}
