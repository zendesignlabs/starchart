"use client";

import { useState } from "react";

export function WaitlistForm({ className = "" }: { className?: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "submitting" | "done" | "error">(
    "idle"
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("submitting");

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        setState("error");
        return;
      }

      setState("done");
    } catch {
      setState("error");
    }
  }

  if (state === "done") {
    return (
      <div
        className={`border-4 border-border-black bg-accent-yellow px-6 py-4 font-bold text-text-primary ${className}`}
      >
        You&apos;re on the list. We&apos;ll be in touch.
      </div>
    );
  }

  return (
    <div className={className}>
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <input
          type="email"
          required
          placeholder="your@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="flex-1 border-4 border-border-black bg-background-primary px-4 py-3 text-text-primary placeholder:text-text-secondary font-medium outline-none focus:bg-background-secondary"
        />
        <button
          type="submit"
          disabled={state === "submitting"}
          className="border-4 border-border-black bg-accent-yellow px-6 py-3 font-bold text-text-primary shadow-[4px_4px_0px_0px_#0A0A0A] transition-all hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none active:translate-x-[4px] active:translate-y-[4px] disabled:opacity-60 disabled:cursor-wait"
        >
          {state === "submitting" ? "Joining..." : "Join early access"}
        </button>
      </form>
      {state === "error" && (
        <p className="mt-3 text-sm text-destructive font-bold">
          Something went wrong. Try again.
        </p>
      )}
    </div>
  );
}
