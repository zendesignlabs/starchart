import Link from "next/link";
import { Sparkles } from "lucide-react";
import { WaitlistForm } from "./WaitlistForm";

export function MarketingFooter() {
  return (
    <footer className="border-t-4 border-border-black bg-text-primary text-background-primary">
      <div className="mx-auto max-w-5xl px-6 py-16">
        <div className="mb-10">
          <h3
            className="mb-2 text-2xl font-bold"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Get on the list.
          </h3>
          <p className="mb-6 text-background-secondary">
            Starchart is in early access. If this sounds like the tool
            you&apos;ve been looking for, join the waitlist.
          </p>
          <WaitlistForm />
        </div>

        <div className="flex flex-col gap-8 border-t-2 border-background-secondary/20 pt-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Sparkles
              className="w-4 h-4 fill-accent-yellow text-background-primary"
              strokeWidth={2.5}
            />
            <span
              className="text-sm font-bold"
              style={{
                fontFamily:
                  "var(--font-space-grotesk), Space Grotesk, sans-serif",
              }}
            >
              STARCHART
            </span>
          </div>

          <nav className="flex flex-wrap gap-6 text-sm">
            <Link
              href="/features"
              className="text-background-secondary hover:text-accent-yellow transition-colors"
            >
              Features
            </Link>
            <Link
              href="/about"
              className="text-background-secondary hover:text-accent-yellow transition-colors"
            >
              About
            </Link>
            <Link
              href="/pricing"
              className="text-background-secondary hover:text-accent-yellow transition-colors"
            >
              Pricing
            </Link>
            <Link
              href="/privacy"
              className="text-background-secondary hover:text-accent-yellow transition-colors"
            >
              Privacy
            </Link>
            <Link
              href="/legal"
              className="text-background-secondary hover:text-accent-yellow transition-colors"
            >
              Legal
            </Link>
            <a
              href="https://github.com/zendesignlabs/starchart"
              className="text-background-secondary hover:text-accent-yellow transition-colors"
            >
              Source
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
