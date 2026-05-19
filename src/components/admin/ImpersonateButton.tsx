"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";

interface ImpersonateButtonProps {
  userId: string;
  userName: string;
}

export function ImpersonateButton({ userId, userName }: ImpersonateButtonProps) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [showDialog, setShowDialog] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleImpersonate() {
    setLoading(true);
    try {
      // Step 1: Log the event server-side (audit trail)
      await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, reason: reason || undefined }),
      });

      // Step 2: Trigger impersonation client-side (sets session cookie)
      // Cast to any — authClient.admin exists at runtime but TS types don't include it
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (authClient as any).admin.impersonateUser({ userId });

      // Step 3: Refresh to re-render with impersonated session
      router.refresh();
      router.push("/now");
    } catch (error) {
      console.error("Impersonation failed:", error);
    } finally {
      setLoading(false);
      setShowDialog(false);
    }
  }

  if (showDialog) {
    return (
      <div className="flex items-center gap-2">
        <input
          type="text"
          placeholder="Reason (optional)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="px-2 py-1 text-sm border-2 border-border-black"
        />
        <Button
          size="sm"
          onClick={handleImpersonate}
          disabled={loading}
          className="text-xs"
        >
          {loading ? "..." : "Confirm"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setShowDialog(false)}
          className="text-xs"
        >
          Cancel
        </Button>
      </div>
    );
  }

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => setShowDialog(true)}
      className="text-xs"
      title={`Impersonate ${userName}`}
    >
      Impersonate
    </Button>
  );
}
