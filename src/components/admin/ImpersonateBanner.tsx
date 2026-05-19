"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { useState } from "react";

interface ImpersonateBannerProps {
  impersonatedBy: string;
  targetUserName: string;
}

export function ImpersonateBanner({ impersonatedBy, targetUserName }: ImpersonateBannerProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleStopImpersonating() {
    setLoading(true);
    try {
      // Step 1: Log the stop event server-side
      await fetch("/api/admin/stop-impersonate", {
        method: "POST",
      });

      // Step 2: Stop impersonation client-side (restores admin session cookie)
      // Cast to any — authClient.admin exists at runtime but TS types don't include it
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (authClient as any).admin.stopImpersonating();

      // Step 3: Refresh and redirect to admin users page
      router.refresh();
      router.push("/admin/users");
    } catch (error) {
      console.error("Failed to stop impersonation:", error);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full bg-red-500 border-b-4 border-border-black px-4 py-2 flex items-center justify-between text-white font-bold">
      <span>
        Viewing as <span className="underline">{targetUserName}</span>
      </span>
      <button
        onClick={handleStopImpersonating}
        disabled={loading}
        className="px-3 py-1 bg-white text-red-600 border-2 border-border-black font-bold text-sm hover:bg-red-100 transition-colors shadow-[2px_2px_0px_0px_#0A0A0A]"
      >
        {loading ? "Exiting..." : "Exit"}
      </button>
    </div>
  );
}
