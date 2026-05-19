import type { Metadata } from "next";
import { redirect } from "next/navigation";
import {
  Map,
  BookOpen,
  Library,
  Compass,
  Sparkles,
  UserPlus,
  PenTool,
  Share2,
} from "lucide-react";
import { WaitlistForm } from "@/components/marketing/WaitlistForm";
import { auth } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Starchart — A writing lab for astrologers",
  description:
    "A chart-aware writing environment for astrologers: reports, essays, maps, transits, saved interpretations, and publish-ready prose in one place.",
};

function FeatureVignette({
  icon: Icon,
  title,
  description,
  accent,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
  accent: string;
}) {
  return (
    <div className="border-4 border-border-black bg-background-primary p-6 shadow-[4px_4px_0px_0px_#0A0A0A]">
      <div
        className="mb-4 inline-flex items-center justify-center border-4 border-border-black p-3"
        style={{ backgroundColor: accent }}
      >
        <Icon className="h-6 w-6 text-text-primary" strokeWidth={2.5} />
      </div>
      <h3 className="mb-2 text-xl font-bold text-text-primary">{title}</h3>
      <p className="text-text-secondary leading-relaxed">{description}</p>
    </div>
  );
}

function StepCard({
  number,
  icon: Icon,
  title,
  description,
}: {
  number: number;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  description: string;
}) {
  return (
    <div className="flex gap-5">
      <div className="flex flex-col items-center">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center border-4 border-border-black bg-accent-yellow font-bold text-lg text-text-primary">
          {number}
        </div>
        {number < 3 && (
          <div className="mt-2 h-full w-1 bg-border-black" />
        )}
      </div>
      <div className="pb-10">
        <div className="mb-1 flex items-center gap-2">
          <Icon className="h-5 w-5 text-text-secondary" strokeWidth={2.5} />
          <h3 className="text-lg font-bold text-text-primary">{title}</h3>
        </div>
        <p className="text-text-secondary">{description}</p>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const { data: session } = await auth.getSession();
  if (session) redirect("/now");
  return (
    <>
      {/* Hero */}
      <section className="border-b-4 border-border-black bg-background-primary px-6 py-24 text-center">
        <div className="mx-auto max-w-3xl">
          <h1
            className="mb-6 text-5xl font-bold leading-tight text-text-primary sm:text-6xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Where interpretation lives.
          </h1>
          <p className="mx-auto mb-10 max-w-xl text-lg leading-relaxed text-text-secondary">
            Starchart brings chart data, maps, transits, reusable
            interpretations, and publish-ready prose into one writing
            environment — so you can stay with the meaning instead of managing
            the tools.
          </p>
          <WaitlistForm className="mx-auto max-w-lg" />
        </div>
      </section>

      {/* Problem / Empathy */}
      <section className="border-b-4 border-border-black bg-text-primary px-6 py-20 text-background-primary">
        <div className="mx-auto max-w-3xl">
          <h2
            className="mb-8 text-3xl font-bold sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            You already know what the chart is saying. The hard part is writing
            it down.
          </h2>
          <ul className="space-y-4 text-lg leading-relaxed text-background-secondary">
            <li className="flex gap-3">
              <span className="text-accent-yellow font-bold">&mdash;</span>
              Toggling between ephemeris software, Google Docs, notes, maps, and
              publishing tools
            </li>
            <li className="flex gap-3">
              <span className="text-accent-yellow font-bold">&mdash;</span>
              Copy-pasting planet positions by hand
            </li>
            <li className="flex gap-3">
              <span className="text-accent-yellow font-bold">&mdash;</span>
              Re-explaining ACG lines, transits, and chart context from scratch
              every time
            </li>
            <li className="flex gap-3">
              <span className="text-accent-yellow font-bold">&mdash;</span>
              Reports that look like afterthoughts — plain text, no maps, no
              visual anchor
            </li>
            <li className="flex gap-3">
              <span className="text-accent-yellow font-bold">&mdash;</span>
              Losing your best interpretations because they live in one
              client&apos;s report
            </li>
          </ul>
        </div>
      </section>

      {/* The Studio — Feature Vignettes */}
      <section className="border-b-4 border-border-black bg-background-secondary px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <h2
            className="mb-4 text-center text-3xl font-bold text-text-primary sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            One environment. Charts, maps, interpretations, prose.
          </h2>
          <p className="mx-auto mb-12 max-w-xl text-center text-text-secondary">
            Everything you need to write reports, essays, transit notes, and
            publishable astrology pieces without leaving the draft.
          </p>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            <FeatureVignette
              icon={BookOpen}
              title="Write with the chart beside the sentence"
              description="Insert natal wheels, solar return charts, planet tables, dignities, transits, aspects, and lunation context directly into the draft."
              accent="#FF6B9D"
            />
            <FeatureVignette
              icon={Map}
              title="Drop in astrocartography maps"
              description="Interactive maps with your client's AC, DC, MC, and IC lines. Zoom into a region, show the whole world, or publish a clean static snapshot."
              accent="#00A8FF"
            />
            <FeatureVignette
              icon={Library}
              title="Build an interpretation library"
              description="Save strong passages as reusable interpretations, then insert them as fresh editable copies whenever they’re useful."
              accent="#00FF87"
            />
            <FeatureVignette
              icon={Compass}
              title="Follow the line into place"
              description="Surface nearby cities and sacred sites along astrocartography lines, then bring that geography into the report with maps and callouts."
              accent="#BD00FF"
            />
            <FeatureVignette
              icon={PenTool}
              title="Write essays, not only reports"
              description="Use Writings for transit notes, newsletters, research fragments, and public essays that need astrological context."
              accent="#FFE500"
            />
            <FeatureVignette
              icon={Sparkles}
              title="Publish from the same studio"
              description="Share private report links, export PDFs, or send rendered astrology-rich Writing drafts to your own Ghost site."
              accent="#FF6B9D"
            />
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b-4 border-border-black bg-background-primary px-6 py-20">
        <div className="mx-auto max-w-2xl">
          <h2
            className="mb-12 text-center text-3xl font-bold text-text-primary sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            How it works
          </h2>

          <div className="flex flex-col">
            <StepCard
              number={1}
              icon={UserPlus}
              title="Add a person"
              description="Name, birth data, location. Import from Solar Fire (.SFcht) if you have existing charts."
            />
            <StepCard
              number={2}
              icon={PenTool}
              title="Write the piece"
              description="Slash commands for structure, charts, maps, transits, lunations, parans, tables, images, and saved interpretations. Autosaves as you go."
            />
            <StepCard
              number={3}
              icon={Share2}
              title="Share or publish"
              description="Publish to a private link, add optional password protection, export a PDF, or send a Writing draft to Ghost."
            />
          </div>
        </div>
      </section>

      {/* Audience Mirror */}
      <section className="border-b-4 border-border-black bg-accent-pink/10 px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <h2
            className="mb-8 text-3xl font-bold text-text-primary sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            For practitioners who...
          </h2>
          <ul className="space-y-4 text-lg leading-relaxed text-text-primary">
            <li>
              <span className="text-accent-pink font-bold">&mdash; </span>
              ...write natal, relocation, or solar return reports and want the
              chart context close to the prose
            </li>
            <li>
              <span className="text-accent-pink font-bold">&mdash; </span>
              ...want their reports to look as considered as their readings
            </li>
            <li>
              <span className="text-accent-pink font-bold">&mdash; </span>
              ...think in whole-sign houses and essential dignities
            </li>
            <li>
              <span className="text-accent-pink font-bold">&mdash; </span>
              ...publish essays, newsletters, or transit notes that need more
              than plain text
            </li>
            <li>
              <span className="text-accent-pink font-bold">&mdash; </span>
              ...believe the client deserves more than a Google Doc
            </li>
            <li>
              <span className="text-accent-pink font-bold">&mdash; </span>
              ...want a writing practice, not just a report factory
            </li>
          </ul>
        </div>
      </section>

      {/* Community Signal */}
      <section className="border-b-4 border-border-black bg-background-primary px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xl leading-relaxed text-text-primary">
            <span className="font-bold">Built by a queer astrologer</span> who
            got tired of the tooling gap between knowing what the chart says and
            writing it down for someone else. Starchart is a studio tool —
            intimate, opinionated, and made for practitioners who take the craft
            seriously.
          </p>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-accent-yellow px-6 py-20 border-b-4 border-border-black">
        <div className="mx-auto max-w-2xl text-center">
          <h2
            className="mb-6 text-3xl font-bold text-text-primary sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Ready to write?
          </h2>
          <p className="mb-8 text-lg text-text-primary">
            Starchart is in early access. Get on the list and help shape the
            writing studio astrologers actually need.
          </p>
          <WaitlistForm className="mx-auto max-w-lg" />
        </div>
      </section>
    </>
  );
}
