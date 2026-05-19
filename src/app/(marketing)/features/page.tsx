import type { Metadata } from "next";
import {
  PenTool,
  BarChart3,
  Map,
  Building2,
  Library,
  Share2,
  Sparkles,
} from "lucide-react";
import { WaitlistForm } from "@/components/marketing/WaitlistForm";
import {
  EditorIllustration,
  ChartIllustration,
  MapIllustration,
  CityIllustration,
  MacroLibraryIllustration,
  ImportPublishIllustration,
} from "@/components/marketing/illustrations";

export const metadata: Metadata = {
  title: "Features — Starchart",
  description:
    "A chart-aware writing studio with integrated ephemeris, astrocartography maps, place context, interpretation library, and publishing tools.",
};

function FeatureSection({
  icon: Icon,
  title,
  accent,
  illustration,
  reverse = false,
  children,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  title: string;
  accent: string;
  illustration: React.ReactNode;
  reverse?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="border-b-4 border-border-black px-6 py-16">
      <div className={`mx-auto grid max-w-5xl gap-10 lg:grid-cols-2 lg:items-center ${reverse ? "lg:[direction:rtl]" : ""}`}>
        <div className={reverse ? "lg:[direction:ltr]" : ""}>
          <div className="mb-6 flex items-center gap-4">
            <div
              className="inline-flex items-center justify-center border-4 border-border-black p-3"
              style={{ backgroundColor: accent }}
            >
              <Icon className="h-6 w-6 text-text-primary" strokeWidth={2.5} />
            </div>
            <h2
              className="text-2xl font-bold text-text-primary sm:text-3xl"
              style={{
                fontFamily:
                  "var(--font-space-grotesk), Space Grotesk, sans-serif",
              }}
            >
              {title}
            </h2>
          </div>
          <div className="space-y-3 text-text-secondary leading-relaxed">
            {children}
          </div>
        </div>
        <div className={reverse ? "lg:[direction:ltr]" : ""}>
          {illustration}
        </div>
      </div>
    </section>
  );
}

function FeatureItem({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-1.5 h-2 w-2 flex-shrink-0 bg-border-black" />
      <p>{children}</p>
    </div>
  );
}

export default function FeaturesPage() {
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
            A writing studio that understands astrology
          </h1>
          <p className="text-lg text-text-secondary">
            Every feature exists to keep chart data, interpretation, place, and
            publication close to the sentence you are writing.
          </p>
        </div>
      </section>

      {/* Writing Environment */}
      <FeatureSection
        icon={PenTool}
        title="Writing Environment"
        accent="#FFE500"
        illustration={<EditorIllustration />}
      >
        <FeatureItem>
          Distraction-free writing canvas — one column, one focus
        </FeatureItem>
        <FeatureItem>
          Slash commands for structure, charts, maps, transits, lunations,
          parans, tables, images, quotes, and saved interpretations
        </FeatureItem>
        <FeatureItem>
          Bubble menu for inline formatting, links, highlights, and saving
          strong passages back to your Interpretation Library
        </FeatureItem>
        <FeatureItem>
          Autosave with conflict detection for moving between devices without
          turning writing into file management
        </FeatureItem>
        <FeatureItem>
          Reports for client deliverables and Writings for essays, newsletters,
          research fragments, and public astrology pieces
        </FeatureItem>
      </FeatureSection>

      {/* Charts & Ephemeris */}
      <FeatureSection
        icon={BarChart3}
        title="Charts & Sky Data"
        accent="#FF6B9D"
        illustration={<ChartIllustration />}
        reverse
      >
        <FeatureItem>
          Swiss Ephemeris calculations built in, so the astrological data stays
          near the writing
        </FeatureItem>
        <FeatureItem>
          Inline natal wheels, solar return charts, and transit biwheels rendered
          directly in the draft
        </FeatureItem>
        <FeatureItem>
          Planet position tables, essential dignities, in-sky aspects, transits
          to natal placements, and lunation context
        </FeatureItem>
        <FeatureItem>
          Natal, relocation, and solar return report workflows, with transit and
          lunation blocks available wherever they help the piece
        </FeatureItem>
        <FeatureItem>
          Whole-sign houses and traditional dignity tables for practitioners who
          want the craft respected, not flattened
        </FeatureItem>
      </FeatureSection>

      {/* Astrocartography & Maps */}
      <FeatureSection
        icon={Map}
        title="Astrocartography & Maps"
        accent="#00A8FF"
        illustration={<MapIllustration />}
      >
        <FeatureItem>
          Interactive astrocartography maps with AC, DC, MC, and IC line overlays
        </FeatureItem>
        <FeatureItem>
          Regional zoom for detailed place work or world overview for the big
          picture
        </FeatureItem>
        <FeatureItem>
          Choose which lines show, adjust opacity, and select map styles that fit
          the report
        </FeatureItem>
        <FeatureItem>
          Publish-time static snapshots for fast, clean reader-facing reports
        </FeatureItem>
        <FeatureItem>
          Map blocks stay interpretive: visual anchor first, technical apparatus
          second
        </FeatureItem>
      </FeatureSection>

      {/* Place Context */}
      <FeatureSection
        icon={Building2}
        title="Place Context"
        accent="#BD00FF"
        illustration={<CityIllustration />}
        reverse
      >
        <FeatureItem>
          Surface nearby cities along a client’s astrocartography lines without
          leaving the report
        </FeatureItem>
        <FeatureItem>
          Sacred and pilgrimage sites can appear alongside population centers
          when they matter to the interpretation
        </FeatureItem>
        <FeatureItem>
          Smart clustering and deduplication keep the geography readable instead
          of overwhelming
        </FeatureItem>
        <FeatureItem>
          The geometry is handled for you. You stay with the question: what does
          this place make available?
        </FeatureItem>
      </FeatureSection>

      {/* Interpretation Library */}
      <FeatureSection
        icon={Library}
        title="Interpretation Library"
        accent="#00FF87"
        illustration={<MacroLibraryIllustration />}
      >
        <FeatureItem>
          Save strong client-specific writing as reusable interpretations
        </FeatureItem>
        <FeatureItem>
          Organize entries by astrology-native categories like planet-angle,
          cluster, paran, and bridge
        </FeatureItem>
        <FeatureItem>
          Tags and search help you find the language you already know is yours
        </FeatureItem>
        <FeatureItem>
          Two-column layout support lets you pair images with interpretations
          when the symbolism needs a visual anchor
        </FeatureItem>
        <FeatureItem>
          Each insertion is a fresh editable copy. Your library grows from your
          practice without freezing your prose.
        </FeatureItem>
      </FeatureSection>

      {/* Writings & Publishing */}
      <FeatureSection
        icon={Sparkles}
        title="Writings & Publishing"
        accent="#FF6B9D"
        illustration={<ImportPublishIllustration />}
        reverse
      >
        <FeatureItem>
          Use Writings for essays, transit notes, newsletters, and pieces that
          need astrological context without belonging to one client report
        </FeatureItem>
        <FeatureItem>
          Publish stable Starchart links for reports or writings, with optional
          password protection for sensitive work
        </FeatureItem>
        <FeatureItem>
          Export PDFs with publication-minded typography and static chart/map
          rendering
        </FeatureItem>
        <FeatureItem>
          Send rendered Writing snapshots to your own Ghost site as drafts —
          Ghost remains where final publishing happens
        </FeatureItem>
        <FeatureItem>
          Import from Solar Fire and export your people, reports, writings, and
          library data as JSON when you need to take your work with you
        </FeatureItem>
      </FeatureSection>

      {/* Import, Export & Publishing */}
      <FeatureSection
        icon={Share2}
        title="Practice Data"
        accent="#FFE500"
        illustration={<ImportPublishIllustration />}
      >
        <FeatureItem>
          Person records keep birth data, chart calculations, reports, and solar
          return charts connected
        </FeatureItem>
        <FeatureItem>
          Solar Fire .SFcht import helps bring an existing chart library into the
          studio
        </FeatureItem>
        <FeatureItem>
          Library import/export supports backup, migration, and future sharing
          workflows
        </FeatureItem>
        <FeatureItem>
          Full JSON export keeps early-access data portable
        </FeatureItem>
      </FeatureSection>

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
            Sound like the studio you&apos;ve been looking for?
          </h2>
          <WaitlistForm className="mx-auto max-w-lg" />
        </div>
      </section>
    </>
  );
}
