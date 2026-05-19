import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { ReportStatus } from "@/generated/prisma/enums";
import { renderNodes } from "@/lib/renderNodes";
import { publishedProseStyles } from "@/lib/publishedStyles";
import PasswordGateClient from "./PasswordGateClient";
import MapExploreHandler from "./MapExploreHandler";
import { ChartTooltipsClient } from "@/components/published/ChartTooltipsClient";
import { verifyShareUnlockValue } from "@/lib/publicShareAccess";

export const dynamic = "force-dynamic";

interface PublicReportPageProps {
  params: Promise<{ shareToken: string }>;
  searchParams?: Promise<{ pdf?: string }>;
}

export default async function PublicReportPage({ params, searchParams }: PublicReportPageProps) {
  const { shareToken } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const isPdfMode = resolvedSearchParams.pdf === "true";

  const report = await prisma.report.findUnique({
    where: { shareToken },
    include: { person: { select: { name: true, birthDatetime: true, birthTimezone: true, birthPlace: true } } },
  });

  // Fetch practitioner profile for colophon
  const practitioner = report?.userId
    ? await prisma.practitionerProfile.findUnique({ where: { userId: report.userId } })
    : null;

  if (!report || report.status !== ReportStatus.PUBLISHED) {
    notFound();
  }

  // Password gate with real cookie check
  if (report.sharePasswordHash) {
    const cookieStore = await cookies();
    const unlocked = verifyShareUnlockValue("r", shareToken, cookieStore.get(`rp-${shareToken}`)?.value);
    if (!unlocked) {
      return (
        <PasswordGateClient
          shareToken={shareToken}
          reportTitle={report.title}
          personName={report.person.name}
        />
      );
    }
  }

  // Render report content using renderNodes (handles all custom node types)
  const contentHtml = renderNodes(report.publishedContentJson ?? report.contentJson);

  // In PDF mode, convert explore buttons to real links so they're clickable in the PDF
  let finalHtml = contentHtml;
  if (isPdfMode && finalHtml) {
    finalHtml = finalHtml.replace(
      /<button class="explore-btn"[^>]*>\s*Explore interactively →\s*<\/button>/g,
      `<a href="/r/${shareToken}?map=1" style="display:block;margin-top:0.5rem;font-size:0.75rem;color:#3D3D3D;text-decoration:underline;font-weight:500">Explore interactively &rarr;</a>`
    );
  }

  return (
    <main className={`max-w-[800px] mx-auto px-4 sm:px-8 py-8 sm:py-12${isPdfMode ? " pdf-mode" : ""}`}>
      <style>{publishedProseStyles}</style>
      <h1
        className="text-2xl sm:text-3xl font-bold mb-2"
        style={{ fontFamily: "var(--font-space-grotesk), 'Space Grotesk', sans-serif" }}
      >
        {report.title}
      </h1>
      <p className="text-text-secondary font-medium mb-1">{report.person.name}</p>
      <p className="text-xs text-text-secondary/70 mb-8">
        {new Intl.DateTimeFormat('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          timeZoneName: 'short',
          timeZone: report.person.birthTimezone,
        }).format(new Date(report.person.birthDatetime))}
        {report.person.birthPlace ? ` — ${report.person.birthPlace}` : ''}
      </p>
      {contentHtml ? (
        <div
          className="prose prose-neutral max-w-none"
          dangerouslySetInnerHTML={{ __html: finalHtml }}
        />
      ) : (
        <p className="text-text-secondary italic">No content yet.</p>
      )}
      {/* Signature text — styled like report content */}
      {practitioner?.signatureText && (
        <div className="mt-10 text-sm text-neutral-600 whitespace-pre-line leading-relaxed">
          {practitioner.signatureText}
        </div>
      )}
      {/* Practitioner colophon + legal/source links */}
      <footer className="mt-12 pt-6 border-t border-neutral-200 text-center text-xs text-neutral-400 space-y-1">
        {practitioner && (practitioner.name || practitioner.practiceName) && (
          <>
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
          </>
        )}
        <p className="pt-3">
          Powered by Starchart · {" "}
          <a href="/privacy" className="text-neutral-400 hover:text-neutral-600 underline underline-offset-2">Privacy</a>
          {" · "}
          <a href="/legal" className="text-neutral-400 hover:text-neutral-600 underline underline-offset-2">Legal</a>
          {" · "}
          <a href="https://github.com/zendesignlabs/starchart" className="text-neutral-400 hover:text-neutral-600 underline underline-offset-2">Source code</a>
        </p>
      </footer>
      {/* Attaches click handlers to .explore-btn elements rendered by renderNodes */}
      {!isPdfMode && <MapExploreHandler />}
      {!isPdfMode && <ChartTooltipsClient />}
    </main>
  );
}
