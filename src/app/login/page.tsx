"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth/client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);

  // Beta waitlist inline form
  const [showBetaForm, setShowBetaForm] = useState(false);
  const [betaEmail, setBetaEmail] = useState("");
  const [betaState, setBetaState] = useState<"idle" | "submitting" | "done" | "error">("idle");

  // Invite token validation state
  const [inviteValid, setInviteValid] = useState<boolean | null>(null); // null = validating
  const [inviteEmail, setInviteEmail] = useState<string>("");

  useEffect(() => {
    if (!token) {
      // No token in URL — sign-in only mode, no signup toggle
      setInviteValid(false);
      return;
    }

    // Validate the invite token
    setInviteValid(null); // loading
    fetch(`/api/invite?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data: { valid: boolean; email?: string }) => {
        if (data.valid && data.email) {
          setInviteValid(true);
          setInviteEmail(data.email);
          setEmail(data.email);
          setIsSignUp(true);
        } else {
          // Invalid, expired, or used token — redirect to waitlist
          router.replace("/waitlist");
        }
      })
      .catch(() => {
        router.replace("/waitlist");
      });
  }, [token, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const result = isSignUp
        ? await authClient.signUp.email({ email, password, name })
        : await authClient.signIn.email({ email, password });

      if (result.error) {
        toast.error(result.error.message ?? (isSignUp ? "Sign up failed" : "Sign in failed"));
      } else {
        if (isSignUp) {
          // Call post-signup endpoint for admin bootstrap + invite token consumption
          await fetch("/api/auth/post-signup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ inviteToken: token }),
          });
        }
        router.push("/now");
      }
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  // Show loading spinner while validating invite token
  if (token && inviteValid === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background-primary">
        <div className="w-full max-w-sm border-4 border-border-black bg-background-primary p-8 shadow-[6px_6px_0px_0px_#0A0A0A]">
          <h1 className="mb-1 text-xl font-bold tracking-tight text-text-primary font-['Space_Grotesk'] uppercase tracking-wide">
            Starchart
          </h1>
          <p className="mt-6 text-sm text-text-secondary text-center">Verifying invite...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background-primary">
      <div className="w-full max-w-sm border-4 border-border-black bg-background-primary p-8 shadow-[6px_6px_0px_0px_#0A0A0A]">
        <h1 className="mb-1 text-xl font-bold tracking-tight text-text-primary font-['Space_Grotesk'] uppercase tracking-wide">
          Starchart
        </h1>
        {showBetaForm ? (
          <>
            <p className="mb-6 text-sm text-text-secondary">
              Starchart is in invite-only beta. Leave your email and we&apos;ll
              reach out with demo access soon.
            </p>
            {betaState === "done" ? (
              <div className="border-4 border-border-black bg-accent-yellow px-4 py-3 text-center text-sm font-bold text-text-primary">
                You&apos;re on the list. We&apos;ll be in touch.
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setBetaState("submitting");
                  try {
                    const res = await fetch("/api/waitlist", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ email: betaEmail }),
                    });
                    setBetaState(res.ok ? "done" : "error");
                  } catch {
                    setBetaState("error");
                  }
                }}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="beta-email">Email</Label>
                  <Input
                    id="beta-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={betaEmail}
                    onChange={(e) => setBetaEmail(e.target.value)}
                    autoFocus
                  />
                </div>
                <Button type="submit" disabled={betaState === "submitting"} className="mt-2 w-full">
                  {betaState === "submitting" ? "Joining..." : "Join early access"}
                </Button>
                {betaState === "error" && (
                  <p className="text-sm text-destructive font-bold text-center">
                    Something went wrong. Try again.
                  </p>
                )}
              </form>
            )}
            {betaState !== "done" && (
              <button
                type="button"
                onClick={() => setShowBetaForm(false)}
                className="mt-4 w-full text-center text-sm text-text-secondary hover:text-text-primary"
              >
                Already have an account? Sign in
              </button>
            )}
          </>
        ) : (
          <>
            <p className="mb-6 text-sm text-text-secondary">
              {isSignUp ? "Create your account" : "Sign in to your account"}
            </p>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {isSignUp && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="name">Name</Label>
                  <Input
                    id="name"
                    type="text"
                    autoComplete="name"
                    placeholder="Your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={inviteValid && isSignUp ? inviteEmail : email}
                  onChange={(e) => {
                    if (!(inviteValid && isSignUp)) {
                      setEmail(e.target.value);
                    }
                  }}
                  disabled={!!(inviteValid && isSignUp)}
                  required
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" disabled={loading} className="mt-2 w-full">
                {loading
                  ? isSignUp
                    ? "Creating account…"
                    : "Signing in…"
                  : isSignUp
                  ? "Sign up"
                  : "Sign in"}
              </Button>
            </form>
            {inviteValid && (
              <button
                type="button"
                onClick={() => setIsSignUp(!isSignUp)}
                className="mt-4 w-full text-center text-sm text-text-secondary hover:text-text-primary"
              >
                {isSignUp ? "Already have an account? Sign in" : "Have an invite? Sign up"}
              </button>
            )}
            {!inviteValid && !isSignUp && (
              <button
                type="button"
                onClick={() => setShowBetaForm(true)}
                className="mt-4 w-full text-center text-sm text-text-secondary hover:text-text-primary"
              >
                No account? Join our beta.
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background-primary">
          <div className="w-full max-w-sm border-4 border-border-black bg-background-primary p-8 shadow-[6px_6px_0px_0px_#0A0A0A]">
            <h1 className="mb-1 text-xl font-bold tracking-tight text-text-primary font-['Space_Grotesk'] uppercase tracking-wide">
              Starchart
            </h1>
          </div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
