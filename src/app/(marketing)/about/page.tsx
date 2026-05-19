import type { Metadata } from "next";
import { Flame, Sparkles, User, Leaf } from "lucide-react";
import { WaitlistForm } from "@/components/marketing/WaitlistForm";

export const metadata: Metadata = {
  title: "About — Starchart",
  description:
    "A writing lab for astrologers, built by a queer astrologer. The philosophy behind Starchart.",
};

function ValueBlock({
  icon: Icon,
  title,
  accent,
  children,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  accent: string;
  children: React.ReactNode;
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
      <p className="text-text-secondary leading-relaxed">{children}</p>
    </div>
  );
}

export default function AboutPage() {
  return (
    <>
      {/* Who Built This */}
      <section className="border-b-4 border-border-black bg-background-primary px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <h1
            className="mb-8 text-4xl font-bold text-text-primary sm:text-5xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Why I built this
          </h1>
          <div className="space-y-6 text-lg leading-relaxed text-text-secondary">
            <p>
              I&apos;m{" "}
              <a
                href="https://zenlara.com"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-text-primary border-b-2 border-accent-yellow hover:bg-accent-yellow/30 transition-colors"
              >
                Zen Lara
              </a>
              — a queer astrologer and design leader, and the person behind
              Starchart.
            </p>
            <p>
              I&apos;ve spent years leading design for digital products. When I
              turned that lens on my astrology practice, I saw the same gap I&apos;d
              seen in every other domain: the tools didn&apos;t match the craft.
              So I started building the one I wanted.
            </p>
            <p>
              The gap between astrological <em>knowing</em> and astrological{" "}
              <em>writing</em> is where I was losing the most time and energy.
              Every relocation report meant toggling between Astro Gold for
              chart data, Google Docs for prose, a spreadsheet for city lookups,
              and a notes app for my interpretation library. The actual writing
              — the part where I synthesize what I see in the chart into
              something a client can hold onto — kept getting buried under
              logistics.
            </p>
            <p>
              Starchart is what I wished I had. A writing lab with the ephemeris,
              the maps, the interpretation library, and publishing pathways built
              in — so I can stay in the flow of writing instead of
              context-switching between five apps.
            </p>
          </div>
        </div>
      </section>

      {/* Why This Exists */}
      <section className="border-b-4 border-border-black bg-text-primary px-6 py-20 text-background-primary">
        <div className="mx-auto max-w-3xl">
          <h2
            className="mb-8 text-3xl font-bold sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Reports are a relational act.
          </h2>
          <div className="space-y-6 text-lg leading-relaxed text-background-secondary">
            <p>
              A report is how you give a client something to return to. It&apos;s
              how the reading outlasts the session. The tool that helps you write
              it should honor that — by being beautiful, thoughtful, and
              integrated.
            </p>
            <p>
              Existing tools are either too technical (ephemeris software with no
              writing environment) or too generic (Google Docs doesn&apos;t know
              what an ACG line is). Starchart exists in the space between — a
              writing environment that understands astrology.
            </p>
          </div>
        </div>
      </section>

      {/* Design Philosophy */}
      <section className="border-b-4 border-border-black bg-background-secondary px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <h2
            className="mb-8 text-3xl font-bold text-text-primary sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Design philosophy
          </h2>
          <div className="space-y-6 text-lg leading-relaxed text-text-secondary">
            <p>
              Starchart uses a neobrutalist aesthetic — bold, geometric,
              high-contrast. No soft gradients, no rounded corners. Clarity over
              decoration. The design mirrors the precision of the work: both
              rigorous and creative, nothing hidden.
            </p>
            <p>
              The editor is distraction-free by design. One column, one focus.
              Every feature exists because a practitioner needed it while writing
              a report. Nothing exists because &ldquo;the market wants it.&rdquo;
            </p>
            <p>
              Whole-sign houses. Essential dignities with Dorothean triplicities
              and Egyptian terms. The tool respects the tradition.
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="border-b-4 border-border-black bg-background-primary px-6 py-20">
        <div className="mx-auto max-w-5xl">
          <h2
            className="mb-10 text-center text-3xl font-bold text-text-primary sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Values
          </h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <ValueBlock icon={Flame} title="Liberatory practice" accent="#BD00FF">
              Astrology as a tool for self-knowledge, not prediction or
              determinism. The writing environment supports nuance, not
              templates. Your interpretation is yours — Starchart just gives you
              a better place to develop it.
            </ValueBlock>
            <ValueBlock icon={Sparkles} title="Queer by design" accent="#FF6B9D">
              Not an afterthought. The tool, the language, the community signal
              — built from this perspective from day one. This isn&apos;t a
              neutral product trying to appeal to everyone. It&apos;s a studio
              tool built for people like me.
            </ValueBlock>
            <ValueBlock icon={User} title="Solo practitioner solidarity" accent="#00A8FF">
              This is a studio tool, not an enterprise platform. One astrologer,
              one editor, one practice. No team features, no admin roles, no
              upsell to a &ldquo;pro tier.&rdquo; Just the tools you need.
            </ValueBlock>
            <ValueBlock icon={Leaf} title="Organic over optimized" accent="#00FF87">
              A thinking lab, not a report factory. The goal is better writing,
              not faster output. Starchart won&apos;t auto-generate your
              interpretations. It gives you the environment to write them well.
            </ValueBlock>
          </div>
        </div>
      </section>

      {/* What's Next */}
      <section className="border-b-4 border-border-black bg-background-secondary px-6 py-20">
        <div className="mx-auto max-w-3xl">
          <h2
            className="mb-8 text-3xl font-bold text-text-primary sm:text-4xl"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            What&apos;s next
          </h2>
          <div className="space-y-6 text-lg leading-relaxed text-text-secondary">
            <p>
              Starchart is being shaped in public, close to the realities of a
              working astrology practice. The next layer is less about adding
              noise and more about making the right context easier to reach.
            </p>
            <ul className="space-y-3">
              <li className="flex gap-3">
                <span className="mt-1 h-3 w-3 flex-shrink-0 border-2 border-border-black bg-accent-yellow" />
                <span>
                  <strong className="text-text-primary">
                    Context-aware Library surfacing
                  </strong>{" "}
                  — Starchart will make the most relevant saved interpretations
                  easier to find from the chart you&apos;re writing with.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-1 h-3 w-3 flex-shrink-0 border-2 border-border-black bg-accent-yellow" />
                <span>
                  <strong className="text-text-primary">
                    More chart workflows
                  </strong>{" "}
                  — Transit and synastry report scaffolds are next after natal,
                  relocation, and solar return.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="mt-1 h-3 w-3 flex-shrink-0 border-2 border-border-black bg-accent-yellow" />
                <span>
                  <strong className="text-text-primary">
                    More publishing polish
                  </strong>{" "}
                  — Cleaner exports, richer share pages, and stronger handoff to
                  the places you already publish.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-accent-yellow px-6 py-16 text-center">
        <div className="mx-auto max-w-2xl">
          <h2
            className="mb-6 text-3xl font-bold text-text-primary"
            style={{
              fontFamily:
                "var(--font-space-grotesk), Space Grotesk, sans-serif",
            }}
          >
            Want to try it?
          </h2>
          <p className="mb-8 text-lg text-text-primary">
            Starchart is in early access. Join the list and I&apos;ll be in
            touch.
          </p>
          <WaitlistForm className="mx-auto max-w-lg" />
        </div>
      </section>
    </>
  );
}
