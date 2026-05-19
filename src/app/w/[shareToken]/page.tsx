import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { WritingStatus } from "@/generated/prisma/enums";
import { renderNodes } from "@/lib/renderNodes";
import { publishedProseStyles } from "@/lib/publishedStyles";
import PasswordGateClient from "./PasswordGateClient";
import MapExploreHandler from "@/app/r/[shareToken]/MapExploreHandler";
import { ChartTooltipsClient } from "@/components/published/ChartTooltipsClient";
import type { ChartContext } from "@/types/writing";
import { verifyShareUnlockValue } from "@/lib/publicShareAccess";

export const dynamic = "force-dynamic";

interface PublicWritingPageProps {
  params: Promise<{ shareToken: string }>;
  searchParams?: Promise<{ pdf?: string }>;
}

export default async function PublicWritingPage({ params, searchParams }: PublicWritingPageProps) {
  const { shareToken } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const isPdfMode = resolvedSearchParams.pdf === "true";

  const writing = await prisma.writing.findUnique({
    where: { shareToken },
  });

  // Fetch practitioner profile for colophon
  const practitioner = writing?.userId
    ? await prisma.practitionerProfile.findUnique({ where: { userId: writing.userId } })
    : null;

  if (!writing || writing.status !== WritingStatus.PUBLISHED) {
    notFound();
  }

  // Password gate with real cookie check — use "wp" prefix to distinguish from Report "rp"
  if (writing.sharePasswordHash) {
    const cookieStore = await cookies();
    const unlocked = verifyShareUnlockValue("w", shareToken, cookieStore.get(`wp-${shareToken}`)?.value);
    if (!unlocked) {
      return (
        <PasswordGateClient
          shareToken={shareToken}
          writingTitle={writing.title}
        />
      );
    }
  }

  // Render writing content using renderNodes (handles all custom node types)
  const contentHtml = renderNodes(writing.publishedContentJson ?? writing.contentJson);

  // Parse chart contexts and hydrate person birth data
  const chartContexts = (writing.chartContextsJson as unknown as ChartContext[]) ?? [];
  const personIds = chartContexts
    .filter((ctx): ctx is ChartContext & { source: "person" } => ctx.source === "person")
    .map(ctx => ctx.personId);
  const personMap = new Map<string, { birthDatetime: Date; birthTimezone: string; birthPlace: string }>();
  if (personIds.length > 0) {
    const people = await prisma.person.findMany({
      where: { id: { in: personIds }, userId: writing.userId },
      select: { id: true, birthDatetime: true, birthTimezone: true, birthPlace: true },
    });
    for (const p of people) personMap.set(p.id, p);
  }

  return (
    <main className={`max-w-[800px] mx-auto px-4 sm:px-8 py-8 sm:py-12${isPdfMode ? " pdf-mode" : ""}`}>
      <style>{publishedProseStyles}</style>
      <h1
        className="text-2xl sm:text-3xl font-bold mb-8"
        style={{ fontFamily: "var(--font-space-grotesk), 'Space Grotesk', sans-serif" }}
      >
        {writing.title}
      </h1>
      {contentHtml ? (
        <div
          className="prose prose-neutral max-w-none"
          dangerouslySetInnerHTML={{ __html: contentHtml }}
        />
      ) : (
        <p className="text-text-secondary italic">No content yet.</p>
      )}

      {/* Chart Data metadata section */}
      {chartContexts.length > 0 && (
        <>
          <hr className="border-t border-neutral-200 my-8" />
          <p className="text-xs font-bold uppercase tracking-wider text-text-secondary mb-3">
            Chart Data
          </p>
          <div className="space-y-2">
            {chartContexts.map((ctx, i) => {
              let name: string;
              let detail: string | null = null;

              if (ctx.source === "person") {
                name = ctx.personName;
                const person = personMap.get(ctx.personId);
                if (person) {
                  const dt = new Date(person.birthDatetime);
                  const formatted = dt.toLocaleDateString("en-US", {
                    month: "long", day: "numeric", year: "numeric",
                    timeZone: person.birthTimezone || "UTC",
                  });
                  const time = dt.toLocaleTimeString("en-US", {
                    hour: "numeric", minute: "2-digit",
                    timeZone: person.birthTimezone || "UTC",
                  });
                  detail = `${formatted} at ${time} — ${person.birthPlace}`;
                }
              } else if (ctx.source === "new_chart") {
                name = ctx.label;
                const dt = new Date(ctx.birthDatetime);
                const formatted = dt.toLocaleDateString("en-US", {
                  month: "long", day: "numeric", year: "numeric",
                  timeZone: ctx.birthTimezone || "UTC",
                });
                const time = dt.toLocaleTimeString("en-US", {
                  hour: "numeric", minute: "2-digit",
                  timeZone: ctx.birthTimezone || "UTC",
                });
                detail = `${formatted} at ${time} — ${ctx.birthPlace}`;
              } else {
                name = `Current Transits — ${ctx.locationName}`;
                const dt = new Date(ctx.snapshotDatetime);
                detail = dt.toLocaleDateString("en-US", {
                  month: "long", day: "numeric", year: "numeric",
                  hour: "numeric", minute: "2-digit",
                  timeZone: "UTC",
                });
              }

              return (
                <div key={ctx.id ?? i} className="py-2">
                  <p className="text-sm font-bold text-text-primary">{name}</p>
                  {detail && (
                    <p className="text-xs text-text-secondary mt-0.5">{detail}</p>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* Signature text — styled like report content */}
      {practitioner?.signatureText && (
        <div className="mt-10 text-sm text-neutral-600 whitespace-pre-line leading-relaxed">
          {practitioner.signatureText}
        </div>
      )}
      {/* Practitioner colophon */}
      {practitioner && (practitioner.name || practitioner.practiceName) && (
        <footer className="mt-12 pt-6 border-t border-neutral-200 text-center text-xs text-neutral-400 space-y-0.5">
          {practitioner.name && <p>{practitioner.name}</p>}
          {practitioner.practiceName && <p>{practitioner.practiceName}</p>}
          {practitioner.website && (
            <p>
              <a
                href={practitioner.website.startsWith("http") ? practitioner.website : `https://${practitioner.website}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neutral-400 hover:text-neutral-600 underline underline-offset-2"
              >
                {practitioner.website}
              </a>
            </p>
          )}
        </footer>
      )}
      {/* Attaches click handlers to .explore-btn elements rendered by renderNodes */}
      {!isPdfMode && <MapExploreHandler />}
      {!isPdfMode && <ChartTooltipsClient />}
    </main>
  );
}
