import type { Metadata } from "next";
import { WaitlistForm } from "@/components/marketing/WaitlistForm";

export const metadata: Metadata = {
  title: "Pricing — Starchart",
  description:
    "Starchart is in early access. Free while in development, built for solo practitioners.",
};

const includedFeatures = [
  "Report and Writing editor",
  "Natal, relocation, and solar return report support",
  "Swiss Ephemeris calculations",
  "Astrocartography maps and place context",
  "Interpretation Library",
  "Transit, aspect, and lunation blocks",
  "Private share links and password protection",
  "PDF export",
  "Ghost draft publishing for Writings",
  "JSON export/import for your data and library",
];

export default function PricingPage() {
  return (
    <>
      {/* Hero */}
      <section className="border-b-4 border-border-black bg-background-primary px-6 py-20 text-center">
        <div className="mx-auto max-w-3xl">
          <h1
            className="mb-4 text-4xl font-bold text-text-primary sm:text-5xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Pricing
          </h1>
          <p className="text-lg text-text-secondary">
            Starchart is built for one astrologer’s practice: one seat, full
            features, no fake free tier, no team plan hiding the good parts.
          </p>
        </div>
      </section>

      {/* Pricing Card */}
      <section className="border-b-4 border-border-black bg-background-secondary px-6 py-20">
        <div className="mx-auto max-w-xl">
          <div className="border-4 border-border-black bg-background-primary shadow-[8px_8px_0px_0px_#0A0A0A]">
            {/* Header */}
            <div className="border-b-4 border-border-black bg-accent-yellow px-8 py-6">
              <h2
                className="text-2xl font-bold text-text-primary"
                style={{
                  fontFamily:
                    "var(--font-space-grotesk), Space Grotesk, sans-serif",
                }}
              >
                Early Access
              </h2>
              <p className="mt-1 text-text-primary">
                Free while the tool is still being shaped with real practitioners
              </p>
            </div>

            {/* Features */}
            <div className="px-8 py-6">
              <ul className="space-y-3 text-text-secondary">
                {includedFeatures.map((feature) => (
                  <li key={feature} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 flex-shrink-0 bg-accent-green" />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>

            {/* CTA */}
            <div className="border-t-4 border-border-black px-8 py-6">
              <WaitlistForm />
            </div>
          </div>
        </div>
      </section>

      {/* FAQ-style notes */}
      <section className="border-b-4 border-border-black bg-background-primary px-6 py-20">
        <div className="mx-auto max-w-3xl space-y-8">
          <div>
            <h3
              className="mb-2 text-xl font-bold text-text-primary"
              style={{
                fontFamily:
                  "var(--font-space-grotesk), Space Grotesk, sans-serif",
              }}
            >
              Will there be a paid plan?
            </h3>
            <p className="text-text-secondary leading-relaxed">
              Eventually, yes — a single solo-practitioner tier with full
              features. No freemium, no team plans, no feature gating. Pricing
              will be announced before the free period ends, and early access
              users will be the first to know.
            </p>
          </div>
          <div>
            <h3
              className="mb-2 text-xl font-bold text-text-primary"
              style={{
                fontFamily:
                  "var(--font-space-grotesk), Space Grotesk, sans-serif",
              }}
            >
              What does early access mean?
            </h3>
            <p className="text-text-secondary leading-relaxed">
              Starchart is actively evolving. Early access means you can use the
              tool while the edges are still being refined, and your feedback can
              shape what becomes stable. The commitment is the same either way:
              your work stays portable.
            </p>
          </div>
          <div>
            <h3
              className="mb-2 text-xl font-bold text-text-primary"
              style={{
                fontFamily:
                  "var(--font-space-grotesk), Space Grotesk, sans-serif",
              }}
            >
              Why no team tier?
            </h3>
            <p className="text-text-secondary leading-relaxed">
              Starchart is a studio tool. It&apos;s built for one astrologer
              working with their clients, not for firms or agencies. Keeping the
              scope tight means every feature can be designed for that one use
              case — and done well.
            </p>
          </div>
          <div>
            <h3
              className="mb-2 text-xl font-bold text-text-primary"
              style={{
                fontFamily:
                  "var(--font-space-grotesk), Space Grotesk, sans-serif",
              }}
            >
              What happens to my data during early access?
            </h3>
            <p className="text-text-secondary leading-relaxed">
              Your data is yours. Full JSON export is always available. If
              Starchart isn&apos;t for you, take everything with you.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
