"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewWritingButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/writings", { method: "POST" });
      if (!res.ok) throw new Error();
      const writing = await res.json();
      router.push(`/admin/writings/${writing.id}`);
    } catch {
      setError("Failed to create writing — please try again");
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={loading}
        className={`px-4 py-2 text-sm font-bold bg-accent-yellow text-text-primary border-4 border-border-black shadow-[4px_4px_0px_0px_#0A0A0A] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_#0A0A0A] transition-all ${loading ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        {loading ? "Creating..." : "+ New Writing"}
      </button>
      {error && (
        <p className="text-xs text-[#FF0000] mt-1 text-right">{error}</p>
      )}
    </div>
  );
}
